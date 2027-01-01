import { NextResponse } from "next/server";
import {
  logAdminAction,
  OPS_HEADERS,
  OPS_UNLOCK_COOKIE,
  requireOpsAdmin,
} from "@/lib/ops/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireOpsAdmin({ requireUnlocked: false });
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "ops_console_lock",
    targetType: "security",
    targetId: operator.id,
  });

  const res = NextResponse.json(
    { ok: true },
    { status: 200, headers: OPS_HEADERS }
  );
  res.cookies.set(OPS_UNLOCK_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
