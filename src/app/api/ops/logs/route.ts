import { NextResponse } from "next/server";
import { OPS_HEADERS, requireOpsAdmin } from "@/lib/ops/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;

  const { data, error } = await admin
    .from("admin_logs")
    .select("id, admin_user_id, action, target_type, target_id, details, created_at")
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  return NextResponse.json(
    { ok: true, logs: data || [] },
    { status: 200, headers: OPS_HEADERS }
  );
}
