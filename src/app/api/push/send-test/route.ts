import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAppSettings,
  getUserControl,
  isSessionKilled,
} from "@/lib/ops/controls";
import { isWebPushConfigured, sendPushToUsers } from "@/lib/push/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const rateBucket = new Map<string, number[]>();

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const hits = (rateBucket.get(userId) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= 6) {
    rateBucket.set(userId, hits);
    return false;
  }
  hits.push(now);
  rateBucket.set(userId, hits);
  return true;
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sesi tidak valid. Silakan masuk terlebih dahulu.",
        errorEn: "Invalid session. Please sign in first.",
      },
      { status: 401, headers: NO_STORE }
    );
  }

  const [appSettings, userControl] = await Promise.all([
    getAppSettings(),
    getUserControl(user.id),
  ]);

  if (isSessionKilled(userControl, user.last_sign_in_at)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Sesi kamu telah diakhiri. Silakan masuk kembali.",
        errorEn: "Your session has been terminated. Please sign in again.",
      },
      { status: 401, headers: NO_STORE }
    );
  }

  if (userControl.is_banned || userControl.push_disabled || !appSettings.push_global_enabled) {
    return NextResponse.json(
      {
        ok: false,
        error: "Pengiriman notifikasi HP sedang dibatasi atau dinonaktifkan sementara.",
        errorEn: "Push notifications are currently restricted or temporarily paused.",
      },
      { status: 403, headers: NO_STORE }
    );
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error: "Kunci VAPID Web Push belum dikonfigurasi di server.",
        errorEn: "Web Push VAPID keys are not configured on the server.",
      },
      { status: 503, headers: NO_STORE }
    );
  }

  if (!checkRateLimit(user.id)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Batas uji notifikasi HP (6x/jam) tercapai. Coba lagi nanti ya.",
        errorEn: "Test push limit (6/hour) reached. Please try again later.",
      },
      { status: 429, headers: NO_STORE }
    );
  }

  let language: "id" | "en" = "id";
  try {
    const body = (await req.json()) as { language?: string };
    if (body.language === "en") language = "en";
  } catch {
    // Default to Indonesian
  }

  const userName =
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    (language === "en" ? "Student" : "Mahasiswa");

  const result = await sendPushToUsers([user.id], {
    title:
      language === "en"
        ? "Jadwalin · Push Active"
        : "Jadwalin · Notifikasi HP Aktif",
    body:
      language === "en"
        ? `Hi ${userName}! Deadline reminders and class announcements will appear right on your phone.`
        : `Halo ${userName}! Pengingat deadline & pengumuman kelas akan langsung muncul di layar HP-mu.`,
    tag: "jadwalin-test",
    url: "/",
  });

  if (result.targetedSubscriptions === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: "Belum ada perangkat yang terdaftar. Aktifkan sakelar Notifikasi HP dulu ya.",
        errorEn: "No subscribed device found. Enable the Push Notifications toggle first.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createAdminClient();
  if (admin) {
    await admin
      .from("push_delivery_logs")
      .insert({
        user_id: user.id,
        event_key: "test",
        status: result.delivered > 0 ? "sent" : "failed",
        error_message: result.delivered > 0 ? null : result.error || null,
      })
      .then(
        () => {},
        () => {}
      );
  }

  if (result.delivered === 0) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Gagal mengirim ke perangkat terdaftar. Coba matikan lalu nyalakan ulang Notifikasi HP.",
        errorEn:
          "Could not reach your registered device. Try toggling Push Notifications off and on again.",
      },
      { status: 502, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      delivered: result.delivered,
      message: `Notifikasi uji berhasil dikirim ke ${result.delivered} perangkat!`,
      messageEn: `Test notification sent to ${result.delivered} device(s)!`,
    },
    { status: 200, headers: NO_STORE }
  );
}
