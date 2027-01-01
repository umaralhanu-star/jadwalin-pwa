import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUserControl, isSessionKilled } from "@/lib/ops/controls";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const MAX_DEVICES_PER_USER = 5;
const subscribeRateBucket = new Map<string, number[]>();

function checkSubscribeRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const hits = (subscribeRateBucket.get(userId) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (hits.length >= 20) {
    subscribeRateBucket.set(userId, hits);
    return false;
  }
  hits.push(now);
  subscribeRateBucket.set(userId, hits);
  return true;
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { ok: false, error: "Sesi tidak valid." },
      { status: 401, headers: NO_STORE }
    );
  }

  const { count } = await supabase
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  return NextResponse.json(
    { ok: true, count: count ?? 0 },
    { status: 200, headers: NO_STORE }
  );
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
        error: "Silakan masuk terlebih dahulu.",
        errorEn: "Please sign in first.",
      },
      { status: 401, headers: NO_STORE }
    );
  }

  const userControl = await getUserControl(user.id);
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

  if (userControl.is_banned || userControl.push_disabled) {
    return NextResponse.json(
      {
        ok: false,
        error: "Layanan notifikasi HP pada akunmu sedang dibatasi.",
        errorEn: "Push notifications are currently restricted on your account.",
      },
      { status: 403, headers: NO_STORE }
    );
  }

  if (!checkSubscribeRateLimit(user.id)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Terlalu banyak permintaan pendaftaran perangkat. Coba lagi nanti.",
        errorEn: "Too many device subscription requests. Please try again later.",
      },
      { status: 429, headers: NO_STORE }
    );
  }

  let body: { endpoint?: string; p256dh?: string; auth?: string };
  try {
    body = (await req.json()) as {
      endpoint?: string;
      p256dh?: string;
      auth?: string;
    };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid.", errorEn: "Invalid payload." },
      { status: 400, headers: NO_STORE }
    );
  }

  const endpoint = (body.endpoint || "").trim();
  const p256dh = (body.p256dh || "").trim();
  const auth = (body.auth || "").trim();

  if (
    !endpoint.startsWith("https://") ||
    endpoint.length > 2048 ||
    p256dh.length < 16 ||
    auth.length < 8
  ) {
    return NextResponse.json(
      {
        ok: false,
        error: "Data langganan push tidak valid.",
        errorEn: "Invalid push subscription data.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  const userAgent = (req.headers.get("user-agent") || "").slice(0, 240) || null;

  const { error: upsertErr } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,endpoint" }
    );

  if (upsertErr) {
    console.error("[/api/push/subscribe] upsert failed:", upsertErr.message);
    return NextResponse.json(
      {
        ok: false,
        error: "Gagal menyimpan langganan notifikasi. Coba lagi sebentar ya.",
        errorEn: "Failed to save notification subscription. Please try again.",
      },
      { status: 500, headers: NO_STORE }
    );
  }

  // Enforce cap of MAX_DEVICES_PER_USER by pruning oldest extra subscriptions
  const { data: userSubs } = await supabase
    .from("push_subscriptions")
    .select("id")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (userSubs && userSubs.length > MAX_DEVICES_PER_USER) {
    const staleIds = userSubs.slice(MAX_DEVICES_PER_USER).map((s) => s.id);
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .in("id", staleIds);
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { ok: false, error: "Sesi tidak valid." },
      { status: 401, headers: NO_STORE }
    );
  }

  let endpoint = "";
  try {
    const body = (await req.json()) as { endpoint?: string };
    endpoint = (body.endpoint || "").trim();
  } catch {
    endpoint = "";
  }

  if (endpoint) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("user_id", user.id)
      .eq("endpoint", endpoint);
  } else {
    await supabase.from("push_subscriptions").delete().eq("user_id", user.id);
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE });
}
