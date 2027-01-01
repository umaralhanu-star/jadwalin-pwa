import { NextRequest, NextResponse } from "next/server";
import { logAdminAction, OPS_HEADERS, requireOpsAdmin } from "@/lib/ops/auth";
import { isUuid } from "@/lib/supabase/mappers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;

  const { data: items, error } = await admin
    .from("feedback")
    .select(
      "id, user_id, rating, category, message, attachment_name, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(150);

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  const userIds = Array.from(
    new Set(
      (items || [])
        .map((i) => i.user_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  const profileMap = new Map<string, { full_name: string; email: string }>();
  if (userIds.length > 0) {
    const { data: profs } = await admin
      .from("profiles")
      .select("id, full_name, email")
      .in("id", userIds);
    for (const p of profs || []) {
      profileMap.set(p.id, { full_name: p.full_name, email: p.email });
    }
  }

  const enriched = (items || []).map((f) => {
    const prof = f.user_id ? profileMap.get(f.user_id) : undefined;
    return {
      id: f.id,
      userId: f.user_id,
      userName: prof?.full_name || "Anonim",
      userEmail: prof?.email || "-",
      rating: f.rating,
      category: f.category,
      message: f.message,
      attachmentName: f.attachment_name,
      appVersion: null,
      createdAt: f.created_at,
    };
  });

  return NextResponse.json(
    { ok: true, items: enriched },
    { status: 200, headers: OPS_HEADERS }
  );
}

export async function DELETE(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;
  const id = req.nextUrl.searchParams.get("id")?.trim() || "";
  if (!isUuid(id)) {
    return NextResponse.json(
      { ok: false, error: "ID feedback tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const { error } = await admin.from("feedback").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "feedback_delete",
    targetType: "feedback",
    targetId: id,
  });

  return NextResponse.json({ ok: true }, { status: 200, headers: OPS_HEADERS });
}
