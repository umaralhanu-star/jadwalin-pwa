import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/supabase/mappers";
import {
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
        error: "Masukkan nomor WhatsApp yang valid terlebih dahulu (contoh: 0812xxxxxxxx).",
        errorEn: "Please enter a valid WhatsApp number first (e.g. 0812xxxxxxxx).",
      },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Verify live Supabase session (cloud account vs demo sandbox)
  let cloudUserId: string | null = null;
  let cloudUserName: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      cloudUserId = user.id;
      cloudUserName =
        (user.user_metadata?.full_name as string | undefined) ||
        user.email?.split("@")[0] ||
        null;
    }
  } catch {
    // Non-fatal: treat as unauthenticated / demo sandbox
  }

  const allowDemoRealSend = process.env.ALLOW_DEMO_WA_TEST === "true";

  // Protect personal Fonnte quota: unauthenticated demo mode defaults to safe simulation
  if (!cloudUserId && !allowDemoRealSend) {
    return NextResponse.json(
      {
        ok: true,
        mode: "demo_simulation",
        normalizedTarget,
        message: `Mode Demo: Simulasi pengingat WA berhasil ke ${rawNumber}. Masuk dengan akun Google/Email untuk mengirim pesan WhatsApp asli.`,
        messageEn: `Demo Mode: Simulated WA reminder sent to ${rawNumber}. Sign in with a Google/Email account to send real WhatsApp messages.`,
      },
      { status: 200, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  // Rate limit check (per user or per IP+phone)
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rateKey = cloudUserId
    ? `wa-test:user:${cloudUserId}`
    : `wa-test:demo:${ip}:${normalizedTarget}`;
  const maxHits = cloudUserId ? 5 : 2;
  const windowMs = cloudUserId ? 60 * 60 * 1000 : 15 * 60 * 1000;

  if (!checkMemoryRateLimit(rateKey, maxHits, windowMs)) {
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

  const userName =
    body.userName?.trim() ||
    cloudUserName ||
    (language === "en" ? "Student" : "Mahasiswa");

  const nextTask = body.nextTask;
  const message =
    nextTask && nextTask.title && nextTask.deadline
      ? buildTaskReminderMessage({
          userName,
          taskTitle: nextTask.title,
          courseName:
            nextTask.course || (language === "en" ? "Course" : "Mata Kuliah"),
          deadlineIso: nextTask.deadline,
          hoursBefore,
          timeFormat,
          language,
          elenaUrl: nextTask.elenaUrl,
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
    return NextResponse.json(
      {
        ok: false,
        provider: "fonnte",
        error: `Gagal mengirim WhatsApp via Fonnte: ${sendResult.error || "Kesalahan tidak diketahui"}`,
        errorEn: `Failed to send WhatsApp via Fonnte: ${sendResult.error || "Unknown error"}`,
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
