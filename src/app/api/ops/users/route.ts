import { NextResponse } from "next/server";
import { OPS_HEADERS, requireOpsAdmin, isAdminUserId } from "@/lib/ops/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { admin } = auth;

  // Start of today WIB for daily Alin usage count
  const wibDateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const startOfDayIso = `${wibDateStr}T00:00:00+07:00`;

  const [
    profilesRes,
    controlsRes,
    membershipsRes,
    tasksRes,
    alinAllRes,
    alinTodayRes,
    pushSubsRes,
  ] = await Promise.all([
    admin
      .from("profiles")
      .select(
        "id, email, full_name, major, semester, avatar_url, whatsapp_number, wa_reminder_enabled, language, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(300),
    admin
      .from("user_controls")
      .select(
        "user_id, is_banned, banned_reason, banned_at, force_logout_at, alin_daily_limit, wa_disabled, push_disabled, dev_notes, updated_at"
      ),
    admin.from("class_members").select("user_id"),
    admin.from("tasks").select("user_id").is("class_id", null),
    admin.from("alin_messages").select("user_id").eq("role", "user"),
    admin
      .from("alin_messages")
      .select("user_id")
      .eq("role", "user")
      .gte("created_at", startOfDayIso),
    admin.from("push_subscriptions").select("user_id"),
  ]);

  if (profilesRes.error) {
    return NextResponse.json(
      { ok: false, error: profilesRes.error.message },
      { status: 500, headers: OPS_HEADERS }
    );
  }

  const controlMap = new Map(
    (controlsRes.data || []).map((c) => [c.user_id, c])
  );

  const countBy = (rows: { user_id: string | null }[] | null) => {
    const map = new Map<string, number>();
    for (const r of rows || []) {
      if (!r.user_id) continue;
      map.set(r.user_id, (map.get(r.user_id) || 0) + 1);
    }
    return map;
  };

  const classCounts = countBy(membershipsRes.data);
  const taskCounts = countBy(tasksRes.data);
  const alinCounts = countBy(alinAllRes.data);
  const alinTodayCounts = countBy(alinTodayRes.data);
  const pushCounts = countBy(pushSubsRes.data);

  const users = (profilesRes.data || []).map((p) => {
    const ctrl = controlMap.get(p.id);
    return {
      id: p.id,
      email: p.email,
      fullName: p.full_name,
      major: p.major,
      semester: p.semester,
      avatarUrl: p.avatar_url,
      whatsappNumber: p.whatsapp_number,
      waReminderEnabled: p.wa_reminder_enabled,
      language: p.language,
      createdAt: p.created_at,
      isSelfAdmin: isAdminUserId(p.id),
      stats: {
        classes: classCounts.get(p.id) || 0,
        tasks: taskCounts.get(p.id) || 0,
        alinTotal: alinCounts.get(p.id) || 0,
        alinToday: alinTodayCounts.get(p.id) || 0,
        pushDevices: pushCounts.get(p.id) || 0,
      },
      controls: {
        isBanned: ctrl?.is_banned ?? false,
        bannedReason: ctrl?.banned_reason ?? null,
        bannedAt: ctrl?.banned_at ?? null,
        forceLogoutAt: ctrl?.force_logout_at ?? null,
        alinDailyLimit: ctrl?.alin_daily_limit ?? null,
        waDisabled: ctrl?.wa_disabled ?? false,
        pushDisabled: ctrl?.push_disabled ?? false,
        devNotes: ctrl?.dev_notes ?? null,
      },
    };
  });

  return NextResponse.json(
    { ok: true, users },
    { status: 200, headers: OPS_HEADERS }
  );
}
