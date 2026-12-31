import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/supabase/mappers";
import { isWebPushConfigured, sendPushToUsers } from "@/lib/push/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

interface ClassNotifyBody {
  classId?: string;
  className?: string;
  kind?: "announcement" | "task";
  title?: string;
  message?: string;
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      { ok: true, skipped: "vapid_unconfigured" },
      { status: 200, headers: NO_STORE }
    );
  }

  let body: ClassNotifyBody;
  try {
    body = (await req.json()) as ClassNotifyBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid payload" },
      { status: 400, headers: NO_STORE }
    );
  }

  const classId = (body.classId || "").trim();
  const title = (body.title || "").trim().slice(0, 120);
  const message = (body.message || "").trim().slice(0, 220);
  const kind = body.kind === "task" ? "task" : "announcement";

  if (!isUuid(classId) || !title) {
    return NextResponse.json(
      { ok: false, error: "Missing classId or title" },
      { status: 400, headers: NO_STORE }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Server configuration missing" },
      { status: 503, headers: NO_STORE }
    );
  }

  // Server-side authorization: verify caller is truly an Admin of this class
  const { data: membership } = await admin
    .from("class_members")
    .select("role, classes(name)")
    .eq("class_id", classId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Only Class Admins can broadcast class notifications." },
      { status: 403, headers: NO_STORE }
    );
  }

  const clsObj = Array.isArray(membership.classes)
    ? membership.classes[0]
    : membership.classes;
  const className =
    (clsObj && typeof clsObj === "object" && "name" in clsObj
      ? String(clsObj.name)
      : body.className?.trim()) || "Kelas";

  // Fetch all other members in the class
  const { data: members } = await admin
    .from("class_members")
    .select("user_id")
    .eq("class_id", classId)
    .neq("user_id", user.id);

  const recipientIds = (members || []).map((m) => m.user_id);
  if (recipientIds.length === 0) {
    return NextResponse.json(
      { ok: true, delivered: 0, recipients: 0 },
      { status: 200, headers: NO_STORE }
    );
  }

  const pushTitle =
    kind === "task"
      ? `Tugas Baru · ${className}`
      : `Pengumuman · ${className}`;
  const pushBody = message ? `${title} — ${message}` : title;

  const summary = await sendPushToUsers(recipientIds, {
    title: pushTitle,
    body: pushBody,
    tag: `class-${kind}-${classId}`,
    url: "/",
  });

  return NextResponse.json(
    {
      ok: summary.ok,
      recipients: recipientIds.length,
      delivered: summary.delivered,
    },
    { status: 200, headers: NO_STORE }
  );
}
