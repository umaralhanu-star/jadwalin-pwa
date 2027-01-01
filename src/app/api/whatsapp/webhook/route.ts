import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  dbToUiDayOfWeek,
  dbToUiTaskStatus,
  trimDbTime,
} from "@/lib/supabase/mappers";
import {
  AlinHistoryTurn,
  AlinRequestBody,
  runAlinCompletion,
} from "@/lib/alin/engine";
import {
  getAppSettings,
  getUserAlinCountTodayWib,
  getUserControl,
} from "@/lib/ops/controls";
import {
  getWhatsAppPhoneVariants,
  isFonnteConfigured,
  normalizeWhatsAppNumber,
  sendFonnteMessage,
} from "@/lib/whatsapp/fonnte";
import { formatDeadlineWib } from "@/lib/whatsapp/messages";
import type { ExamType, Language, TimeFormat } from "@/types/jadwalin";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface FonnteWebhookPayload {
  device?: string;
  sender?: string;
  message?: string;
  name?: string;
  member?: string;
  isgroup?: boolean | string;
  type?: string;
}

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") ||
  "https://jadwalin-pwa.vercel.app";

/**
 * Only responds to messages starting with "alin" or "/alin" (case-insensitive)
 * so personal chats on the user's WhatsApp number are NEVER interrupted by the bot,
 * and bot replies (which start with "*Alin · Jadwalin*") never trigger infinite loops.
 */
const TRIGGER_REGEX = /^\/?alin(?:[\s,:!?\-]+([\s\S]*)|$)/i;

// Per-sender sliding-window rate limiter (max 15 messages / 10 min per registered phone number)
const webhookRateBucket = new Map<string, number[]>();
// Strict cooldown for unregistered phone numbers (max 1 static reply / hour, zero Gemini calls)
const unregisteredReplyBucket = new Map<string, number>();
const WEBHOOK_NO_STORE = { "Cache-Control": "private, no-store" };

function checkUnregisteredCooldown(sender: string): boolean {
  const now = Date.now();
  const lastSent = unregisteredReplyBucket.get(sender) || 0;
  if (now - lastSent < 60 * 60 * 1000) return false;
  unregisteredReplyBucket.set(sender, now);
  return true;
}

function checkWebhookRateLimit(sender: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const hits = (webhookRateBucket.get(sender) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (hits.length >= 15) {
    webhookRateBucket.set(sender, hits);
    return false;
  }
  hits.push(now);
  webhookRateBucket.set(sender, hits);
  return true;
}

function getTodayWib(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function verifyWebhookSecret(req: NextRequest): boolean {
  const expected = process.env.FONNTE_WEBHOOK_SECRET?.trim();
  // Fail-closed: reject all webhook requests unless FONNTE_WEBHOOK_SECRET is configured
  if (!expected) return false;

  const provided =
    req.nextUrl.searchParams.get("secret") ||
    req.headers.get("x-webhook-secret") ||
    "";

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

async function parseIncomingPayload(
  req: NextRequest
): Promise<FonnteWebhookPayload | null> {
  const contentType = req.headers.get("content-type") || "";
  try {
    if (contentType.includes("application/json")) {
      return (await req.json()) as FonnteWebhookPayload;
    }
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const text = await req.text();
      const params = new URLSearchParams(text);
      return {
        device: params.get("device") || undefined,
        sender: params.get("sender") || undefined,
        message: params.get("message") || undefined,
        name: params.get("name") || undefined,
        member: params.get("member") || undefined,
        isgroup: params.get("isgroup") || undefined,
        type: params.get("type") || undefined,
      };
    }
    // Fallback: attempt JSON parse even when content-type is omitted
    const raw = await req.text();
    if (!raw.trim()) return null;
    return JSON.parse(raw) as FonnteWebhookPayload;
  } catch {
    return null;
  }
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      service: "jadwalin-whatsapp-alin-webhook",
      triggerPrefix: "alin <pesan> / /alin <pesan>",
      fonnteConfigured: isFonnteConfigured(),
      webhookSecretConfigured: Boolean(process.env.FONNTE_WEBHOOK_SECRET?.trim()),
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: NextRequest) {
  if (!verifyWebhookSecret(req)) {
    return NextResponse.json(
      { ok: false, error: "Invalid or missing webhook secret" },
      { status: 401, headers: WEBHOOK_NO_STORE }
    );
  }

  const payload = await parseIncomingPayload(req);
  if (!payload) {
    return NextResponse.json({ ok: true, ignored: "empty_payload" });
  }

  const rawSender = (payload.sender || "").trim();
  const rawMessage = (payload.message || "").trim();

  // 1. Safety guard: ignore group chats completely
  const isGroup =
    payload.isgroup === true ||
    payload.isgroup === "true" ||
    rawSender.includes("@g.us") ||
    Boolean(payload.member && payload.member.trim());

  if (isGroup || !rawSender || !rawMessage) {
    return NextResponse.json({ ok: true, ignored: "group_or_empty" });
  }

  // 2. Safety guard: ignore non-trigger messages so personal WA chats are untouched
  const triggerMatch = rawMessage.match(TRIGGER_REGEX);
  if (!triggerMatch) {
    return NextResponse.json({ ok: true, ignored: "no_alin_prefix" });
  }

  const userPrompt = (triggerMatch[1] || "").trim().slice(0, 1500);
  const normalizedSender = normalizeWhatsAppNumber(rawSender);

  if (!normalizedSender) {
    return NextResponse.json(
      { ok: true, ignored: "invalid_sender" },
      { headers: WEBHOOK_NO_STORE }
    );
  }

  if (!checkWebhookRateLimit(normalizedSender)) {
    return NextResponse.json(
      { ok: true, ignored: "rate_limited" },
      { status: 429, headers: WEBHOOK_NO_STORE }
    );
  }

  // 3. Look up registered Jadwalin profile by phone number variants
  const admin = createAdminClient();
  let matchedProfile: {
    id: string;
    full_name: string;
    email: string;
    language: string;
    time_format: string;
  } | null = null;

  if (admin) {
    const variants = getWhatsAppPhoneVariants(normalizedSender);
    if (variants.length > 0) {
      const { data: profiles } = await admin
        .from("profiles")
        .select("id, full_name, email, language, time_format")
        .in("whatsapp_number", variants)
        .limit(1);

      if (profiles && profiles.length > 0) {
        matchedProfile = profiles[0];
      }
    }
  }

  // 3b. Block unregistered phone numbers BEFORE calling Gemini API (protects Gemini & Fonnte quotas)
  if (!matchedProfile) {
    const canSendNotice = checkUnregisteredCooldown(normalizedSender);
    if (canSendNotice && isFonnteConfigured()) {
      const registerReply = [
        `*Alin · Jadwalin*`,
        "",
        `Nomor WhatsApp ini belum terhubung ke akun Jadwalin.`,
        `Masuk ke ${APP_URL} lalu simpan nomor WhatsApp-mu di menu *Pengingat WhatsApp* agar bisa chat langsung dengan Alin.`,
      ].join("\n");
      await sendFonnteMessage({
        target: normalizedSender,
        message: registerReply,
      });
    }
    return NextResponse.json(
      {
        ok: true,
        ignored: "unregistered_number",
        notified: canSendNotice,
      },
      { status: 200, headers: WEBHOOK_NO_STORE }
    );
  }

  const language: Language = matchedProfile.language === "en" ? "en" : "id";

  // 3c. Enforce global kill-switch & user controls before running Alin AI over WhatsApp
  const [appSettings, userControl] = await Promise.all([
    getAppSettings(admin),
    getUserControl(matchedProfile.id, admin),
  ]);

  if (
    !appSettings.wa_global_enabled ||
    !appSettings.ai_global_enabled ||
    userControl.is_banned ||
    userControl.wa_disabled
  ) {
    return NextResponse.json(
      { ok: true, ignored: "restricted_or_paused" },
      { status: 200, headers: WEBHOOK_NO_STORE }
    );
  }

  if (userControl.alin_daily_limit !== null) {
    const usedToday = await getUserAlinCountTodayWib(matchedProfile.id, admin);
    if (
      userControl.alin_daily_limit <= 0 ||
      usedToday >= userControl.alin_daily_limit
    ) {
      return NextResponse.json(
        { ok: true, ignored: "daily_limit_reached" },
        { status: 200, headers: WEBHOOK_NO_STORE }
      );
    }
  }
  const timeFormat: TimeFormat =
    matchedProfile.time_format === "12h" ? "12h" : "24h";
  const userName =
    matchedProfile.full_name?.trim() ||
    payload.name?.trim() ||
    (language === "en" ? "Student" : "Mahasiswa");

  // 4. Help message when user just sends "alin" or "/alin"
  if (!userPrompt) {
    const helpReply =
      language === "en"
        ? [
            `*Alin · Jadwalin*`,
            "",
            `Hi ${userName}! Ask me anything about your study schedule or tasks by starting your message with *alin*:`,
            `• *alin what are my upcoming tasks?*`,
            `• *alin my schedule tomorrow*`,
            `• *alin add task UX Essay due Friday 23:59*`,
            "",
            `App: ${APP_URL}`,
          ].join("\n")
        : [
            `*Alin · Jadwalin*`,
            "",
            `Halo ${userName}! Kamu bisa tanya tugas, jadwal, atau minta catat tugas langsung dari WA dengan awalan *alin*:`,
            `• *alin tugas terdekat aku apa?*`,
            `• *alin jadwal kuliah besok*`,
            `• *alin catat tugas Makalah UI/UX besok jam 23:59*`,
            "",
            `Buka aplikasi: ${APP_URL}`,
          ].join("\n");

    if (isFonnteConfigured()) {
      await sendFonnteMessage({
        target: normalizedSender,
        message: helpReply,
        typing: true,
      });
    }
    return NextResponse.json({ ok: true, replied: true, intent: "HELP" });
  }

  // 5. Gather user's academic context & recent WhatsApp chat history from Supabase
  const context: NonNullable<AlinRequestBody["context"]> = {
    userName,
    tasks: [],
    schedules: [],
    classes: [],
    events: [],
  };
  let history: AlinHistoryTurn[] = [];

  if (admin && matchedProfile) {
    const userId = matchedProfile.id;

    const [
      membershipsRes,
      personalTasksRes,
      personalSchedulesRes,
      eventsRes,
      historyRes,
    ] = await Promise.all([
      admin
        .from("class_members")
        .select("class_id, role, classes(id, code, name)")
        .eq("user_id", userId),
      admin
        .from("tasks")
        .select("id, title, course_name, due_at, status")
        .eq("user_id", userId)
        .is("class_id", null)
        .order("due_at", { ascending: true })
        .limit(20),
      admin
        .from("schedules")
        .select(
          "day_of_week, event_date, effective_from, effective_until, exceptions, exam_type, course_name, start_time, end_time, room"
        )
        .eq("user_id", userId)
        .is("class_id", null)
        .limit(25),
      admin
        .from("academic_events")
        .select("title, start_date, end_date, category, suspend_classes")
        .eq("user_id", userId)
        .order("start_date", { ascending: true })
        .limit(25),
      admin
        .from("alin_messages")
        .select("role, content")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(6),
    ]);

    const classIds: string[] = [];
    const classesCtx: { code: string; name: string; role: string }[] = [];
    for (const m of membershipsRes.data || []) {
      classIds.push(m.class_id);
      const cls = Array.isArray(m.classes) ? m.classes[0] : m.classes;
      if (cls) {
        classesCtx.push({
          code: cls.code,
          name: cls.name,
          role: m.role,
        });
      }
    }
    context.classes = classesCtx;

    // Combine personal tasks + shared class tasks (respecting task_user_status)
    const tasksCtx: NonNullable<AlinRequestBody["context"]>["tasks"] = (
      personalTasksRes.data || []
    ).map((t) => ({
      title: t.title,
      course: t.course_name || "Mata Kuliah",
      deadline: t.due_at,
      status: dbToUiTaskStatus(t.status),
    }));

    const schedulesCtx: NonNullable<AlinRequestBody["context"]>["schedules"] = (
      personalSchedulesRes.data || []
    ).map((s) => ({
      day: dbToUiDayOfWeek(s.day_of_week),
      date: s.event_date || undefined,
      from: s.effective_from || undefined,
      until: s.effective_until || undefined,
      exceptions:
        Array.isArray(s.exceptions) && s.exceptions.length > 0
          ? s.exceptions
          : undefined,
      exam:
        s.exam_type === "UTS" ||
        s.exam_type === "UAS" ||
        s.exam_type === "Susulan"
          ? (s.exam_type as ExamType)
          : undefined,
      course: s.course_name,
      startTime: trimDbTime(s.start_time),
      endTime: trimDbTime(s.end_time),
      room: s.room || "",
    }));

    if (classIds.length > 0) {
      const [classTasksRes, taskStatusesRes, classSchedulesRes] =
        await Promise.all([
          admin
            .from("tasks")
            .select("id, title, course_name, due_at")
            .in("class_id", classIds)
            .order("due_at", { ascending: true })
            .limit(20),
          admin
            .from("task_user_status")
            .select("task_id, status")
            .eq("user_id", userId),
          admin
            .from("schedules")
            .select(
              "day_of_week, event_date, effective_from, effective_until, exceptions, exam_type, course_name, start_time, end_time, room"
            )
            .in("class_id", classIds)
            .limit(20),
        ]);

      const statusMap = new Map(
        (taskStatusesRes.data || []).map((s) => [s.task_id, s.status])
      );

      for (const ct of classTasksRes.data || []) {
        tasksCtx.push({
          title: ct.title,
          course: ct.course_name || "Mata Kuliah",
          deadline: ct.due_at,
          status: dbToUiTaskStatus(statusMap.get(ct.id)),
        });
      }

      for (const cs of classSchedulesRes.data || []) {
        schedulesCtx.push({
          day: dbToUiDayOfWeek(cs.day_of_week),
          date: cs.event_date || undefined,
          from: cs.effective_from || undefined,
          until: cs.effective_until || undefined,
          exceptions:
            Array.isArray(cs.exceptions) && cs.exceptions.length > 0
              ? cs.exceptions
              : undefined,
          exam:
            cs.exam_type === "UTS" ||
            cs.exam_type === "UAS" ||
            cs.exam_type === "Susulan"
              ? (cs.exam_type as ExamType)
              : undefined,
          course: cs.course_name,
          startTime: trimDbTime(cs.start_time),
          endTime: trimDbTime(cs.end_time),
          room: cs.room || "",
        });
      }
    }

    context.tasks = tasksCtx.slice(0, 20);
    context.schedules = schedulesCtx.slice(0, 25);
    context.events = (eventsRes.data || []).map((e) => ({
      title: e.title,
      startDate: e.start_date,
      endDate: e.end_date,
      category: e.category,
      suspendClasses: e.suspend_classes,
    }));

    history = (historyRes.data || [])
      .reverse()
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        text: m.content,
      }));
  }

  // 6. Run Alin AI engine
  const now = new Date();
  const alinResult = await runAlinCompletion({
    message: userPrompt,
    nowIso: now.toISOString(),
    today: getTodayWib(now),
    language,
    timeFormat,
    history,
    context,
  });

  // 7. Auto-save newly requested task directly to Supabase for registered users
  let savedTaskNote = "";
  if (
    admin &&
    matchedProfile &&
    alinResult.intent === "ADD_TASK" &&
    alinResult.task?.title &&
    alinResult.task?.deadline
  ) {
    const parsedDeadline = new Date(alinResult.task.deadline);
    if (!Number.isNaN(parsedDeadline.getTime())) {
      const { error: insertErr } = await admin.from("tasks").insert({
        user_id: matchedProfile.id,
        title: alinResult.task.title.trim().slice(0, 140),
        course_name:
          alinResult.task.course?.trim() ||
          (language === "en" ? "General Course" : "Mata Kuliah Umum"),
        due_at: parsedDeadline.toISOString(),
        description: alinResult.task.description || null,
        elena_url: alinResult.task.elenaUrl || null,
        status: "todo",
        priority: "medium",
        source: "alin_ai",
      });

      if (!insertErr) {
        const { dateLabel, timeLabel } = formatDeadlineWib(
          parsedDeadline.toISOString(),
          timeFormat,
          language
        );
        savedTaskNote =
          language === "en"
            ? `\n\nSaved to Jadwalin:\n• *${alinResult.task.title}* (${alinResult.task.course})\n• Due: ${dateLabel}, ${timeLabel}`
            : `\n\nTersimpan otomatis di Jadwalin:\n• *${alinResult.task.title}* (${alinResult.task.course})\n• Deadline: ${dateLabel}, pukul ${timeLabel}`;
      }
    }
  }

  const finalReply = `*Alin · Jadwalin*\n\n${alinResult.reply}${savedTaskNote}`;

  // 8. Persist conversation turn to alin_messages (shared continuous thread per user)
  if (admin && matchedProfile) {
    await admin
      .from("alin_messages")
      .insert([
        {
          user_id: matchedProfile.id,
          session_id: matchedProfile.id,
          role: "user",
          content: userPrompt,
          metadata: { channel: "whatsapp", sender: normalizedSender },
        },
        {
          user_id: matchedProfile.id,
          session_id: matchedProfile.id,
          role: "assistant",
          content: alinResult.reply,
          metadata: {
            channel: "whatsapp",
            mode: alinResult.mode,
            intent: alinResult.intent,
          },
        },
      ])
      .then(() => {}, () => {});
  }

  // 9. Reply back via Fonnte
  if (isFonnteConfigured()) {
    const sendRes = await sendFonnteMessage({
      target: normalizedSender,
      message: finalReply,
      typing: true,
    });
    if (!sendRes.ok) {
      console.error("[/api/whatsapp/webhook] Fonnte reply failed:", sendRes.error);
    }
    return NextResponse.json(
      {
        ok: sendRes.ok,
        replied: sendRes.ok,
        intent: alinResult.intent,
        mode: alinResult.mode,
        linkedAccount: true,
      },
      { headers: WEBHOOK_NO_STORE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      replied: false,
      reason: "fonnte_unconfigured",
      intent: alinResult.intent,
      mode: alinResult.mode,
      linkedAccount: true,
    },
    { headers: WEBHOOK_NO_STORE }
  );
}
