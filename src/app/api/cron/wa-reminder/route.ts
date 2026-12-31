import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { runWhatsAppReminderJob } from "@/lib/whatsapp/scheduler";
import { runWebPushReminderJob } from "@/lib/push/scheduler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorizedCronRequest(req: NextRequest): {
  ok: boolean;
  status: number;
  reason?: string;
} {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return {
      ok: false,
      status: 503,
      reason: "CRON_SECRET belum dikonfigurasi di server.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;

  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return {
      ok: false,
      status: 401,
      reason: "Unauthorized",
    };
  }

  return { ok: true, status: 200 };
}

async function handleCron(req: NextRequest) {
  const auth = isAuthorizedCronRequest(req);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.reason },
      { status: auth.status, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const dryRunParam = req.nextUrl.searchParams.get("dryRun");
  const dryRun = dryRunParam === "1" || dryRunParam === "true";

  const [whatsapp, webPush] = await Promise.all([
    runWhatsAppReminderJob({ dryRun }),
    runWebPushReminderJob({ dryRun }),
  ]);

  const ok = whatsapp.ok && webPush.ok;
  return NextResponse.json(
    {
      ok,
      dryRun,
      whatsapp,
      webPush,
      ranAt: whatsapp.ranAt,
    },
    {
      status: ok ? 200 : 500,
      headers: { "Cache-Control": "private, no-store" },
    }
  );
}

export async function GET(req: NextRequest) {
  return handleCron(req);
}

export async function POST(req: NextRequest) {
  return handleCron(req);
}
