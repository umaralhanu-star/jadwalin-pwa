import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AlinRequestBody, runAlinCompletion } from "@/lib/alin/engine";
import {
  getAppSettings,
  getUserAlinCountTodayWib,
  getUserControl,
  isSessionKilled,
} from "@/lib/ops/controls";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };
const MAX_CONTENT_LENGTH_BYTES = 4 * 1024 * 1024; // 4 MB raw JSON cap
const MAX_MESSAGE_CHARS = 2000;
const MAX_IMAGE_BASE64_CHARS = 3_000_000; // ~2.2 MB decoded image
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_TEXT_CHARS = 1000;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

// Lightweight per-instance sliding-window rate limiter per authenticated user
const burstRateBucket = new Map<string, number[]>();
const hourlyRateBucket = new Map<string, number[]>();

function checkSlidingLimit(
  bucket: Map<string, number[]>,
  key: string,
  maxHits: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const hits = (bucket.get(key) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxHits) {
    bucket.set(key, hits);
    const oldest = hits[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  hits.push(now);
  bucket.set(key, hits);
  return { allowed: true, retryAfterSec: 0 };
}

function sanitizeAlinBody(raw: AlinRequestBody): {
  ok: true;
  data: AlinRequestBody;
} | {
  ok: false;
  status: number;
  error: string;
  errorEn: string;
} {
  const message =
    typeof raw.message === "string" ? raw.message.trim() : "";

  if (message.length > MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      status: 400,
      error: `Pesan terlalu panjang (maks. ${MAX_MESSAGE_CHARS} karakter).`,
      errorEn: `Message is too long (max ${MAX_MESSAGE_CHARS} characters).`,
    };
  }

  let imageBase64: string | undefined;
  let imageMimeType: string | undefined;
  if (typeof raw.imageBase64 === "string" && raw.imageBase64.length > 0) {
    if (raw.imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
      return {
        ok: false,
        status: 413,
        error: "Ukuran gambar terlalu besar. Coba unggah gambar yang lebih kecil.",
        errorEn: "Image is too large. Please upload a smaller image.",
      };
    }
    const mime =
      typeof raw.imageMimeType === "string"
        ? raw.imageMimeType.toLowerCase().trim()
        : "image/jpeg";
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      return {
        ok: false,
        status: 400,
        error: "Format gambar harus JPG, PNG, atau WebP.",
        errorEn: "Image format must be JPG, PNG, or WebP.",
      };
    }
    imageBase64 = raw.imageBase64;
    imageMimeType = mime;
  }

  if (!message && !imageBase64) {
    return {
      ok: false,
      status: 400,
      error: "Masukkan pesan atau lampirkan gambar terlebih dahulu.",
      errorEn: "Please enter a message or attach an image first.",
    };
  }

  const history = Array.isArray(raw.history)
    ? raw.history
        .slice(-MAX_HISTORY_TURNS)
        .filter(
          (turn) =>
            turn &&
            (turn.role === "user" || turn.role === "model") &&
            typeof turn.text === "string" &&
            turn.text.trim().length > 0
        )
        .map((turn) => ({
          role: turn.role,
          text: turn.text.slice(0, MAX_HISTORY_TEXT_CHARS),
        }))
    : undefined;

  const ctx = raw.context
    ? {
        userName:
          typeof raw.context.userName === "string"
            ? raw.context.userName.slice(0, 80)
            : undefined,
        tasks: Array.isArray(raw.context.tasks)
          ? raw.context.tasks.slice(0, 30)
          : undefined,
        schedules: Array.isArray(raw.context.schedules)
          ? raw.context.schedules.slice(0, 40)
          : undefined,
        classes: Array.isArray(raw.context.classes)
          ? raw.context.classes.slice(0, 20)
          : undefined,
        events: Array.isArray(raw.context.events)
          ? raw.context.events.slice(0, 30)
          : undefined,
      }
    : undefined;

  return {
    ok: true,
    data: {
      message,
      imageBase64,
      imageMimeType,
      nowIso: typeof raw.nowIso === "string" ? raw.nowIso.slice(0, 40) : undefined,
      today: typeof raw.today === "string" ? raw.today.slice(0, 16) : undefined,
      language: raw.language === "en" ? "en" : "id",
      timeFormat: raw.timeFormat === "12h" ? "12h" : "24h",
      history,
      context: ctx,
    },
  };
}

export async function POST(req: NextRequest) {
  // 1. Require authenticated Supabase Cloud session
  let userId: string | null = null;
  let lastSignInAt: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (!error && user) {
      userId = user.id;
      lastSignInAt = user.last_sign_in_at ?? null;
    }
  } catch {
    userId = null;
  }

  if (!userId) {
    return NextResponse.json(
      {
        error: "Silakan masuk ke akun Jadwalin terlebih dahulu untuk menggunakan Alin AI.",
        errorEn: "Please sign in to your Jadwalin account first to use Alin AI.",
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // 1b. Enforce global AI kill-switch, user ban, and per-user daily quota
  const [appSettings, userControl] = await Promise.all([
    getAppSettings(),
    getUserControl(userId),
  ]);

  if (!appSettings.ai_global_enabled) {
    return NextResponse.json(
      {
        error: "Alin AI sedang dinonaktifkan sementara untuk pemeliharaan sistem.",
        errorEn: "Alin AI is temporarily paused for system maintenance.",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  if (userControl.is_banned) {
    return NextResponse.json(
      {
        error:
          userControl.banned_reason ||
          "Akun kamu sedang ditangguhkan oleh pengelola.",
        errorEn:
          userControl.banned_reason ||
          "Your account has been suspended by the administrator.",
      },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  if (isSessionKilled(userControl, lastSignInAt)) {
    return NextResponse.json(
      {
        error: "Sesi kamu telah diakhiri. Silakan masuk kembali.",
        errorEn: "Your session has been terminated. Please sign in again.",
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (userControl.alin_daily_limit !== null) {
    if (userControl.alin_daily_limit <= 0) {
      return NextResponse.json(
        {
          error: "Akses Alin AI pada akunmu sedang dinonaktifkan oleh pengelola.",
          errorEn: "Alin AI access on your account is currently restricted.",
        },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
    const usedToday = await getUserAlinCountTodayWib(userId);
    if (usedToday >= userControl.alin_daily_limit) {
      return NextResponse.json(
        {
          error: `Kuota harian Alin AI kamu (${userControl.alin_daily_limit} pesan/hari) sudah tercapai. Coba lagi besok ya.`,
          errorEn: `Your daily Alin AI quota (${userControl.alin_daily_limit} messages/day) has been reached. Try again tomorrow.`,
        },
        { status: 429, headers: NO_STORE_HEADERS }
      );
    }
  }

  // 2. Reject oversized requests early
  const contentLength = Number(req.headers.get("content-length") || "0");
  if (contentLength > MAX_CONTENT_LENGTH_BYTES) {
    return NextResponse.json(
      {
        error: "Ukuran permintaan terlalu besar.",
        errorEn: "Request payload is too large.",
      },
      { status: 413, headers: NO_STORE_HEADERS }
    );
  }

  // 3. Per-user sliding-window rate limits (8 req/min burst, 30 req/hour sustained)
  const burstCheck = checkSlidingLimit(burstRateBucket, userId, 8, 60 * 1000);
  if (!burstCheck.allowed) {
    return NextResponse.json(
      {
        error: "Terlalu banyak pesan dalam 1 menit. Tunggu sebentar lalu coba lagi ya.",
        errorEn: "Too many messages in a minute. Please wait a moment and try again.",
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(burstCheck.retryAfterSec),
        },
      }
    );
  }

  const hourlyCheck = checkSlidingLimit(
    hourlyRateBucket,
    userId,
    30,
    60 * 60 * 1000
  );
  if (!hourlyCheck.allowed) {
    return NextResponse.json(
      {
        error: "Batas pemakaian Alin AI per jam (30 pesan) tercapai. Coba lagi nanti ya.",
        errorEn: "Hourly Alin AI limit (30 messages) reached. Please try again later.",
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(hourlyCheck.retryAfterSec),
        },
      }
    );
  }

  // Persistent DB-backed hourly cap (immune to serverless cold starts)
  const admin = createAdminClient();
  if (admin) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: dbHourlyCount } = await admin
      .from("alin_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("role", "user")
      .gte("created_at", oneHourAgo);

    if ((dbHourlyCount ?? 0) >= 30) {
      return NextResponse.json(
        {
          error: "Batas pemakaian Alin AI per jam (30 pesan) tercapai. Coba lagi nanti ya.",
          errorEn: "Hourly Alin AI limit (30 messages) reached. Please try again later.",
        },
        {
          status: 429,
          headers: { ...NO_STORE_HEADERS, "Retry-After": "600" },
        }
      );
    }
  }

  // 4. Parse & validate request body
  let rawBody: AlinRequestBody;
  try {
    rawBody = (await req.json()) as AlinRequestBody;
  } catch {
    return NextResponse.json(
      {
        error: "Payload tidak valid.",
        errorEn: "Invalid request payload.",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const sanitized = sanitizeAlinBody(rawBody);
  if (!sanitized.ok) {
    return NextResponse.json(
      { error: sanitized.error, errorEn: sanitized.errorEn },
      { status: sanitized.status, headers: NO_STORE_HEADERS }
    );
  }

  const result = await runAlinCompletion(sanitized.data);
  return NextResponse.json(result, { headers: NO_STORE_HEADERS });
}
