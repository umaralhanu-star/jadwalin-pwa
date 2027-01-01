import { NextResponse } from "next/server";
import { OPS_HEADERS, requireOpsAdmin } from "@/lib/ops/auth";
import { getAppSettings } from "@/lib/ops/controls";
import { isFonnteConfigured } from "@/lib/whatsapp/fonnte";
import { isWebPushConfigured } from "@/lib/push/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user, admin } = auth;

  const [
    profilesRes,
    bannedRes,
    limitedRes,
    classesRes,
    groupsRes,
    tasksRes,
    alinRes,
    pushSubsRes,
    waLogsRes,
    feedbackRes,
    settings,
  ] = await Promise.all([
    admin.from("profiles").select("id", { count: "exact", head: true }),
    admin
      .from("user_controls")
      .select("user_id", { count: "exact", head: true })
      .eq("is_banned", true),
    admin
      .from("user_controls")
      .select("user_id", { count: "exact", head: true })
      .or("alin_daily_limit.not.is.null,wa_disabled.eq.true,push_disabled.eq.true"),
    admin.from("classes").select("id", { count: "exact", head: true }),
    admin.from("study_groups").select("id", { count: "exact", head: true }),
    admin.from("tasks").select("id", { count: "exact", head: true }),
    admin.from("alin_messages").select("id", { count: "exact", head: true }),
    admin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true }),
    admin.from("wa_reminder_logs").select("id", { count: "exact", head: true }),
    admin.from("feedback").select("id", { count: "exact", head: true }),
    getAppSettings(admin),
  ]);

  return NextResponse.json(
    {
      ok: true,
      operator: {
        id: user.id,
        email: user.email || "",
      },
      metrics: {
        totalUsers: profilesRes.count ?? 0,
        bannedUsers: bannedRes.count ?? 0,
        limitedUsers: limitedRes.count ?? 0,
        totalClasses: classesRes.count ?? 0,
        totalStudyGroups: groupsRes.count ?? 0,
        totalTasks: tasksRes.count ?? 0,
        totalAlinMessages: alinRes.count ?? 0,
        totalPushDevices: pushSubsRes.count ?? 0,
        totalWaLogs: waLogsRes.count ?? 0,
        totalFeedback: feedbackRes.count ?? 0,
      },
      health: {
        supabaseAdmin: true,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        fonnteConfigured: isFonnteConfigured(),
        webPushConfigured: isWebPushConfigured(),
        cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
        adminPinConfigured: Boolean(process.env.ADMIN_ACTION_PIN?.trim()),
      },
      settings,
      serverTime: new Date().toISOString(),
    },
    { status: 200, headers: OPS_HEADERS }
  );
}
