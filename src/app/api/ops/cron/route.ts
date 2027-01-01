import { NextRequest, NextResponse } from "next/server";
import {
  logAdminAction,
  OPS_HEADERS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";
import { runWhatsAppReminderJob } from "@/lib/whatsapp/scheduler";
import { runWebPushReminderJob } from "@/lib/push/scheduler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let body: { dryRun?: boolean; pin?: string } = {};
  try {
    body = (await req.json()) as { dryRun?: boolean; pin?: string };
  } catch {
    body = { dryRun: true };
  }

  const dryRun = body.dryRun !== false;

  // Live cron trigger sends real WA + Push messages -> requires Admin PIN
  if (!dryRun) {
    const pinCheck = await verifyAdminActionPin(
      admin,
      operator.id,
      body.pin,
      "cron:live_run"
    );
    if (!pinCheck.ok) {
      return NextResponse.json(
        { ok: false, error: pinCheck.error },
        { status: pinCheck.status, headers: OPS_HEADERS }
      );
    }
  }

  const [whatsapp, webPush] = await Promise.all([
    runWhatsAppReminderJob({ dryRun }),
    runWebPushReminderJob({ dryRun }),
  ]);

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: dryRun ? "cron_dry_run" : "cron_live_run",
    targetType: "cron",
    targetId: "wa-and-push-reminder",
    details: {
      dryRun,
      waSent: whatsapp.sentCount,
      waWouldSend: whatsapp.wouldSendCount,
      pushSent: webPush.sentCount,
      pushWouldSend: webPush.wouldSendCount,
    },
  });

  return NextResponse.json(
    {
      ok: whatsapp.ok && webPush.ok,
      dryRun,
      whatsapp,
      webPush,
      ranAt: new Date().toISOString(),
    },
    { status: 200, headers: OPS_HEADERS }
  );
}
