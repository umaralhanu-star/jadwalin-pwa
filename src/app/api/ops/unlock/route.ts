import { NextRequest, NextResponse } from "next/server";
import {
  createOpsUnlockToken,
  logAdminAction,
  OPS_HEADERS,
  OPS_UNLOCK_COOKIE,
  OPS_UNLOCK_TTL_SECONDS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireOpsAdmin({ requireUnlocked: false });
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let body: { pin?: string };
  try {
    body = (await req.json()) as { pin?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const pinCheck = await verifyAdminActionPin(
    admin,
    operator.id,
    body.pin,
    "ops:unlock"
  );
  if (!pinCheck.ok) {
    return NextResponse.json(
      { ok: false, error: pinCheck.error },
      { status: pinCheck.status, headers: OPS_HEADERS }
    );
  }

  const token = createOpsUnlockToken(operator.id);
  if (!token) {
    return NextResponse.json(
      { ok: false, error: "Konfigurasi PIN/Secret server belum lengkap." },
      { status: 503, headers: OPS_HEADERS }
    );
  }

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "ops_console_unlock",
    targetType: "security",
    targetId: operator.id,
    details: { ttlSeconds: OPS_UNLOCK_TTL_SECONDS },
  });

  const res = NextResponse.json(
    { ok: true, ttlSeconds: OPS_UNLOCK_TTL_SECONDS },
    { status: 200, headers: OPS_HEADERS }
  );

  res.cookies.set(OPS_UNLOCK_COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OPS_UNLOCK_TTL_SECONDS,
  });

  return res;
}
