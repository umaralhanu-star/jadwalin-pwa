import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";

export const OPS_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
} as const;

// Persistent DB-backed brute-force guard for Admin Action PIN (max 5 failed attempts / 15 min)
const PIN_MAX_FAILS = 5;
const PIN_WINDOW_MS = 15 * 60 * 1000;

export function getConfiguredAdminIds(): string[] {
  const raw = process.env.ADMIN_USER_ID || "";
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminUserId(userId: string | null | undefined): boolean {
  if (!userId) return false;
  const target = userId.trim().toLowerCase();
  if (!target) return false;
  const allowed = getConfiguredAdminIds();
  if (allowed.length === 0) return false;

  const targetBuf = Buffer.from(target, "utf8");
  return allowed.some((id) => {
    const idBuf = Buffer.from(id, "utf8");
    return idBuf.length === targetBuf.length && timingSafeEqual(idBuf, targetBuf);
  });
}

export function stealthNotFoundResponse(): NextResponse {
  return NextResponse.json(
    { error: "Not Found" },
    { status: 404, headers: OPS_HEADERS }
  );
}

export type OpsAuthResult =
  | {
      ok: true;
      user: User;
      admin: NonNullable<ReturnType<typeof createAdminClient>>;
    }
  | {
      ok: false;
      response: NextResponse;
    };

/**
 * Strictly verifies the authenticated Supabase user via getUser() and matches
 * user.id against server-only ADMIN_USER_ID. Returns stealth 404 to everyone else.
 */
export async function requireOpsAdmin(): Promise<OpsAuthResult> {
  if (getConfiguredAdminIds().length === 0) {
    return { ok: false, response: stealthNotFoundResponse() };
  }

  let user: User | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) {
      user = data.user;
    }
  } catch {
    user = null;
  }

  if (!user || !isAdminUserId(user.id)) {
    return { ok: false, response: stealthNotFoundResponse() };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          error: "SUPABASE_SECRET_KEY belum dikonfigurasi di server.",
        },
        { status: 503, headers: OPS_HEADERS }
      ),
    };
  }

  return { ok: true, user, admin };
}

export async function logAdminAction(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  entry: {
    adminUserId: string;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    details?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await admin.from("admin_logs").insert({
      admin_user_id: entry.adminUserId,
      action: entry.action,
      target_type: entry.targetType ?? null,
      target_id: entry.targetId ?? null,
      details: (entry.details ?? {}) as NonNullable<Json>,
    });
  } catch (err) {
    console.error("[ops/logAdminAction] failed:", err);
  }
}

export async function verifyAdminActionPin(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  adminUserId: string,
  providedPin: unknown,
  attemptedAction: string
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const expectedPin = process.env.ADMIN_ACTION_PIN?.trim() || "";
  if (!expectedPin) {
    return {
      ok: false,
      status: 503,
      error:
        "ADMIN_ACTION_PIN belum disetel di server (.env.local / Vercel). Setel PIN dulu sebelum menjalankan aksi berbahaya.",
    };
  }

  // Check persistent failure count in admin_logs across all serverless instances
  const windowStartIso = new Date(Date.now() - PIN_WINDOW_MS).toISOString();
  const { count: recentFailCount } = await admin
    .from("admin_logs")
    .select("id", { count: "exact", head: true })
    .eq("admin_user_id", adminUserId)
    .eq("action", "pin_verification_failed")
    .gte("created_at", windowStartIso);

  const failedSoFar = recentFailCount ?? 0;
  if (failedSoFar >= PIN_MAX_FAILS) {
    return {
      ok: false,
      status: 429,
      error:
        "Terlalu banyak percobaan Admin PIN salah (5/5 dalam 15 menit). Tunggu 15 menit lalu coba lagi.",
    };
  }

  const candidate = typeof providedPin === "string" ? providedPin.trim() : "";
  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expectedPin, "utf8");
  const matched = a.length === b.length && timingSafeEqual(a, b);

  if (!matched) {
    const nextFailCount = failedSoFar + 1;
    await logAdminAction(admin, {
      adminUserId,
      action: "pin_verification_failed",
      targetType: "security",
      targetId: attemptedAction,
      details: {
        attemptedAction,
        failedCountInWindow: nextFailCount,
      },
    });
    return {
      ok: false,
      status: 403,
      error: `Admin PIN salah (${nextFailCount}/${PIN_MAX_FAILS} percobaan dalam 15 menit).`,
    };
  }

  return { ok: true };
}
