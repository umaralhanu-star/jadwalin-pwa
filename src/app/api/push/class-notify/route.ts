import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getAppSettings,
  getRestrictedUserIds,
  getUserControl,
  isSessionKilled,
} from "@/lib/ops/controls";
import { isUuid } from "@/lib/supabase/mappers";
import { isWebPushConfigured, sendPushToUsers } from "@/lib/push/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };
const classNotifyRateBucket = new Map<string, number[]>();

function checkClassNotifyRateLimit(key: string): boolean {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const hits = (classNotifyRateBucket.get(key) || []).filter(
    (ts) => now - ts < windowMs
  );
  if (hits.length >= 10) {
    classNotifyRateBucket.set(key, hits);
    return false;
  }
  hits.push(now);
  classNotifyRateBucket.set(key, hits);
  return true;
}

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

  // Enforce global push kill-switch, user ban, and killed session
  const [appSettings, userControl] = await Promise.all([
    getAppSettings(admin),
    getUserControl(user.id, admin),
  ]);

  if (isSessionKilled(userControl, user.last_sign_in_at)) {
    return NextResponse.json(
      { ok: false, error: "Session terminated" },
      { status: 401, headers: NO_STORE }
    );
  }

  if (
    !appSettings.push_global_enabled ||
    userControl.is_banned ||
    userControl.push_disabled
  ) {
    return NextResponse.json(
      { ok: false, error: "Class push notifications are restricted or paused." },
      { status: 403, headers: NO_STORE }
    );
  }

  if (!checkClassNotifyRateLimit(`${classId}:${user.id}`)) {
    return NextResponse.json(
      {
        ok: false,
        error: "Batas broadcast notifikasi kelas (10x/jam) tercapai.",
      },
      { status: 429, headers: NO_STORE }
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

  // Fetch all other members in the class, excluding banned or push-muted users
  const [membersRes, restrictedIds] = await Promise.all([
    admin
      .from("class_members")
      .select("user_id")
      .eq("class_id", classId)
      .neq("user_id", user.id),
    getRestrictedUserIds("push", admin),
  ]);

  const recipientIds = (membersRes.data || [])
    .map((m) => m.user_id)
    .filter((id) => !restrictedIds.has(id));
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
