import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/supabase/mappers";
import {
  getAppSettings,
  getUserControl,
  isSessionKilled,
} from "@/lib/ops/controls";
import {
  getWhatsAppPhoneVariants,
  isFonnteConfigured,
  isValidWhatsAppNumber,
  normalizeWhatsAppNumber,
  sendFonnteMessage,
} from "@/lib/whatsapp/fonnte";
import {
  buildActivationTestMessage,
  buildTaskReminderMessage,
  leadTimeToHours,
} from "@/lib/whatsapp/messages";
import type { Language, TimeFormat, WaReminderLeadTime } from "@/types/jadwalin";

export const dynamic = "force-dynamic";

interface SendTestPayload {
  waNumber?: string;
  leadTime?: WaReminderLeadTime;
  userName?: string;
  language?: Language;
  timeFormat?: TimeFormat;
  nextTask?: {
    id?: string;
    title: string;
    course: string;
    deadline: string;
    elenaUrl?: string;
  } | null;
}

// Lightweight per-instance rate limiter (protects Fonnte quota in addition to DB check)
const memoryRateBucket = new Map<string, number[]>();

function checkMemoryRateLimit(key: string, maxHits: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (memoryRateBucket.get(key) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxHits) {
    memoryRateBucket.set(key, hits);
    return false;
  }
  hits.push(now);
  memoryRateBucket.set(key, hits);
  return true;
}

function sanitizeHttpUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 500);
  return undefined;
}

export async function POST(req: NextRequest) {
  let body: SendTestPayload;
  try {
    body = (await req.json()) as SendTestPayload;
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Format permintaan tidak valid.",
        errorEn: "Invalid request payload.",
      },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const language: Language = body.language === "en" ? "en" : "id";
  const timeFormat: TimeFormat = body.timeFormat === "12h" ? "12h" : "24h";
  const hoursBefore = leadTimeToHours(body.leadTime);
  const rawNumber = body.waNumber?.trim() || "";
  const normalizedTarget = normalizeWhatsAppNumber(rawNumber);

  if (!isValidWhatsAppNumber(normalizedTarget)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Masukkan nomor WhatsApp yang valid terlebih dahulu (contoh: +62812xxxxxxxx).",
        errorEn: "Please enter a valid WhatsApp number first (e.g. +62812xxxxxxxx).",
      },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Require live Supabase Cloud session
  let cloudUserId: string | null = null;
  let cloudUserName: string | null = null;
  let lastSignInAt: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (!authError && user) {
      cloudUserId = user.id;
      lastSignInAt = user.last_sign_in_at ?? null;
      cloudUserName =
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        null;
    }
  } catch {
    cloudUserId = null;
  }

  if (!cloudUserId) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sesi tidak valid. Silakan masuk terlebih dahulu untuk mengirim uji WhatsApp.",
        errorEn: "Invalid session. Please sign in first to send a test WhatsApp message.",
      },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Per-user memory rate limit (5 tests/hour per instance)
  const rateKey = `wa-test:user:${cloudUserId}`;
  if (!checkMemoryRateLimit(rateKey, 5, 60 * 60 * 1000)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Terlalu banyak uji kirim WA dalam waktu singkat. Coba lagi beberapa menit lagi ya.",
        errorEn: "Too many test WhatsApp requests in a short time. Please try again in a few minutes.",
      },
      { status: 429, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const admin = createAdminClient();

  // Enforce global WA kill-switch & user ban/wa_disabled
  const [appSettings, userControl] = await Promise.all([
    getAppSettings(admin),
    getUserControl(cloudUserId, admin),
  ]);

  if (!appSettings.wa_global_enabled) {
    return NextResponse.json(
      {
        ok: false,
        error: "Layanan bot WhatsApp sedang dinonaktifkan sementara oleh pengelola.",
        errorEn: "WhatsApp bot service is temporarily paused by the administrator.",
      },
      { status: 503, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  if (isSessionKilled(userControl, lastSignInAt)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sesi kamu telah diakhiri. Silakan masuk kembali.",
        errorEn: "Your session has been terminated. Please sign in again.",
      },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  if (userControl.is_banned || userControl.wa_disabled) {
    return NextResponse.json(
      {
        ok: false,
        error: "Akses pengiriman WhatsApp pada akunmu sedang dibatasi.",
        errorEn: "WhatsApp delivery is currently restricted on your account.",
      },
      { status: 403, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Prevent sending test messages to a WhatsApp number owned by another Jadwalin account
  if (admin) {
    const variants = getWhatsAppPhoneVariants(normalizedTarget);
    if (variants.length > 0) {
      const { data: conflict } = await admin
        .from("profiles")
        .select("id")
        .in("whatsapp_number", variants)
        .neq("id", cloudUserId)
        .limit(1);
      if (conflict && conflict.length > 0) {
        return NextResponse.json(
          {
            ok: false,
            error: "Nomor WhatsApp ini sudah terhubung ke akun Jadwalin lain.",
            errorEn: "This WhatsApp number is already linked to another Jadwalin account.",
          },
          { status: 409, headers: { "Cache-Control": "private, no-store" } }
        );
      }
    }
  }

  // Persistent DB rate limit for cloud accounts (max 6 tests per hour)
  if (cloudUserId && admin) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("wa_reminder_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", cloudUserId)
      .eq("reminder_type", "test")
      .gte("sent_at", oneHourAgo);

    if ((count ?? 0) >= 6) {
      return NextResponse.json(
        {
          ok: false,
          error: "Batas uji kirim WA (6x/jam) tercapai. Coba lagi nanti ya.",
          errorEn: "Test WhatsApp limit (6/hour) reached. Please try again later.",
        },
        { status: 429, headers: { "Cache-Control": "private, no-store" } }
      );
    }
  }

  const userName = (
    body.userName?.trim() ||
    cloudUserName ||
    (language === "en" ? "Student" : "Mahasiswa")
  ).slice(0, 80);

  const nextTask = body.nextTask;
  const message =
    nextTask && nextTask.title && nextTask.deadline
      ? buildTaskReminderMessage({
          userName,
          taskTitle: nextTask.title.trim().slice(0, 140),
          courseName: (
            nextTask.course?.trim() ||
            (language === "en" ? "Course" : "Mata Kuliah")
          ).slice(0, 100),
          deadlineIso: nextTask.deadline,
          hoursBefore,
          timeFormat,
          language,
          elenaUrl: sanitizeHttpUrl(nextTask.elenaUrl),
          isTest: true,
        })
      : buildActivationTestMessage({
          userName,
          hoursBefore,
          language,
        });

  if (!isFonnteConfigured()) {
    return NextResponse.json(
      {
        ok: true,
        mode: "simulation",
        normalizedTarget,
        message: `Simulasi WA terkirim ke ${rawNumber} (FONNTE_TOKEN belum dipasang di server).`,
        messageEn: `Simulated WA sent to ${rawNumber} (FONNTE_TOKEN is not configured on the server yet).`,
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const sendResult = await sendFonnteMessage({
    target: normalizedTarget,
    message,
  });

  // Record audit log in Supabase wa_reminder_logs for cloud accounts
  if (cloudUserId && admin) {
    const taskId =
      nextTask?.id && isUuid(nextTask.id) ? nextTask.id : null;
    await admin
      .from("wa_reminder_logs")
      .insert({
        user_id: cloudUserId,
        task_id: taskId,
        phone_number: normalizedTarget,
        provider: sendResult.provider,
        provider_message_id: sendResult.messageId,
        reminder_type: "test",
        status: sendResult.ok ? "sent" : "failed",
        error_message: sendResult.ok ? null : sendResult.error || "Send failed",
      })
      .then(() => {}, () => {});
  }

  if (!sendResult.ok) {
    console.error("[/api/whatsapp/send-test] Fonnte send failed:", sendResult.error);
    return NextResponse.json(
      {
        ok: false,
        provider: "fonnte",
        error: "Gagal mengirim pesan WhatsApp saat ini. Coba lagi beberapa saat lagi.",
        errorEn: "Failed to send WhatsApp message right now. Please try again shortly.",
      },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      mode: "fonnte",
      provider: "fonnte",
      normalizedTarget,
      messageId: sendResult.messageId,
      message: `Pesan WhatsApp asli berhasil dikirim ke ${rawNumber}!`,
      messageEn: `Real WhatsApp message successfully sent to ${rawNumber}!`,
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } }
  );
}
