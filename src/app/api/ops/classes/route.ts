import { NextRequest, NextResponse } from "next/server";
import {
  logAdminAction,
  OPS_HEADERS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";
import { isUuid } from "@/lib/supabase/mappers";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;

  const [classesRes, membersRes, tasksRes, announcementsRes] = await Promise.all([
    admin
      .from("classes")
      .select("id, code, name, created_by, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    admin.from("class_members").select("class_id, role"),
    admin.from("tasks").select("class_id").not("class_id", "is", null),
    admin.from("class_announcements").select("class_id"),
  ]);

  if (classesRes.error) {
    return NextResponse.json(
      { ok: false, error: classesRes.error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  const creatorIds = Array.from(
    new Set(
      (classesRes.data || [])
        .map((c) => c.created_by)
        .filter((id): id is string => Boolean(id))
    )
  );
  const creatorMap = new Map<string, string>();
  if (creatorIds.length > 0) {
    const { data: profs } = await admin
      .from("profiles")
      .select("id, full_name, email")
      .in("id", creatorIds);
    for (const p of profs || []) {
      creatorMap.set(p.id, p.full_name || p.email);
    }
  }

  const memberCountMap = new Map<string, number>();
  const adminCountMap = new Map<string, number>();
  for (const m of membersRes.data || []) {
    memberCountMap.set(m.class_id, (memberCountMap.get(m.class_id) || 0) + 1);
    if (m.role === "admin") {
      adminCountMap.set(m.class_id, (adminCountMap.get(m.class_id) || 0) + 1);
    }
  }

  const taskCountMap = new Map<string, number>();
  for (const t of tasksRes.data || []) {
    if (!t.class_id) continue;
    taskCountMap.set(t.class_id, (taskCountMap.get(t.class_id) || 0) + 1);
  }

  const annCountMap = new Map<string, number>();
  for (const a of announcementsRes.data || []) {
    annCountMap.set(a.class_id, (annCountMap.get(a.class_id) || 0) + 1);
  }

  const classes = (classesRes.data || []).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    creatorName: c.created_by ? creatorMap.get(c.created_by) || "-" : "-",
    createdAt: c.created_at,
    memberCount: memberCountMap.get(c.id) || 0,
    adminCount: adminCountMap.get(c.id) || 0,
    taskCount: taskCountMap.get(c.id) || 0,
    announcementCount: annCountMap.get(c.id) || 0,
  }));

  return NextResponse.json(
    { ok: true, classes },
    { status: 200, headers: OPS_HEADERS }
  );
}

export async function DELETE(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let body: { classId?: string; pin?: string };
  try {
    body = (await req.json()) as { classId?: string; pin?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const classId = (body.classId || "").trim();
  if (!isUuid(classId)) {
    return NextResponse.json(
      { ok: false, error: "classId tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const pinCheck = await verifyAdminActionPin(
    admin,
    operator.id,
    body.pin,
    "class:delete"
  );
  if (!pinCheck.ok) {
    return NextResponse.json(
      { ok: false, error: pinCheck.error },
      { status: pinCheck.status, headers: OPS_HEADERS }
    );
  }

  const { data: cls } = await admin
    .from("classes")
    .select("id, code, name")
    .eq("id", classId)
    .maybeSingle();

  if (!cls) {
    return NextResponse.json(
      { ok: false, error: "Kelas tidak ditemukan." },
      { status: 404, headers: OPS_HEADERS }
    );
  }

  const { error } = await admin.from("classes").delete().eq("id", classId);
  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "class_delete",
    targetType: "class",
    targetId: classId,
    details: { code: cls.code, name: cls.name },
  });

  return NextResponse.json(
    { ok: true, message: `Kelas ${cls.code} (${cls.name}) telah dihapus.` },
    { status: 200, headers: OPS_HEADERS }
  );
}
