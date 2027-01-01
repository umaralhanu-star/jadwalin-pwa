import { NextRequest, NextResponse } from "next/server";
import {
  logAdminAction,
  OPS_HEADERS,
  requireOpsAdmin,
  verifyAdminActionPin,
} from "@/lib/ops/auth";
import { getRestrictedUserIds } from "@/lib/ops/controls";
import { sendPushToUsers } from "@/lib/push/server";
import { isUuid } from "@/lib/supabase/mappers";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

interface BroadcastBody {
  scope?: "all" | "user" | "class";
  targetId?: string;
  title?: string;
  body?: string;
  url?: string;
  pin?: string;
}

export async function POST(req: NextRequest) {
  const auth = await requireOpsAdmin();
  if (!auth.ok) return auth.response;

  const { user: operator, admin } = auth;

  let payload: BroadcastBody;
  try {
    payload = (await req.json()) as BroadcastBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Payload tidak valid." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const scope = payload.scope || "all";
  const title = (payload.title || "").trim().slice(0, 120);
  const messageBody = (payload.body || "").trim().slice(0, 260);
  const url =
    (payload.url || "/").trim().startsWith("/")
      ? (payload.url || "/").trim().slice(0, 200)
      : "/";

  if (!title || !messageBody) {
    return NextResponse.json(
      { ok: false, error: "Judul dan isi notifikasi wajib diisi." },
      { status: 400, headers: OPS_HEADERS }
    );
  }

  const pinCheck = await verifyAdminActionPin(
    admin,
    operator.id,
    payload.pin,
    `broadcast:${scope}`
  );
  if (!pinCheck.ok) {
    return NextResponse.json(
      { ok: false, error: pinCheck.error },
      { status: pinCheck.status, headers: OPS_HEADERS }
    );
  }

  const restrictedIds = await getRestrictedUserIds("push", admin);
  let targetUserIds: string[] = [];

  if (scope === "all") {
    const { data: subs, error } = await admin
      .from("push_subscriptions")
      .select("user_id");
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }
    targetUserIds = Array.from(
      new Set(
        (subs || [])
          .map((s) => s.user_id)
          .filter((id) => !restrictedIds.has(id))
      )
    );
  } else if (scope === "user") {
    const uid = (payload.targetId || "").trim();
    if (!isUuid(uid)) {
      return NextResponse.json(
        { ok: false, error: "Pilih target user yang valid." },
        { status: 400, headers: OPS_HEADERS }
      );
    }
    targetUserIds = [uid];
  } else if (scope === "class") {
    const cid = (payload.targetId || "").trim();
    if (!isUuid(cid)) {
      return NextResponse.json(
        { ok: false, error: "Pilih target kelas yang valid." },
        { status: 400, headers: OPS_HEADERS }
      );
    }
    const { data: members, error } = await admin
      .from("class_members")
      .select("user_id")
      .eq("class_id", cid);
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 500, headers: OPS_HEADERS }
      );
    }
    targetUserIds = Array.from(
      new Set(
        (members || [])
          .map((m) => m.user_id)
          .filter((id) => !restrictedIds.has(id))
      )
    );
  }

  const summary = await sendPushToUsers(targetUserIds, {
    title,
    body: messageBody,
    url,
    tag: `ops-broadcast-${Date.now()}`,
  });

  await logAdminAction(admin, {
    adminUserId: operator.id,
    action: "broadcast_push",
    targetType: scope,
    targetId: payload.targetId || "all",
    details: {
      title,
      targetedUsers: targetUserIds.length,
      targetedSubscriptions: summary.targetedSubscriptions,
      delivered: summary.delivered,
      failed: summary.failed,
      pruned: summary.pruned,
    },
  });

  return NextResponse.json(
    {
      ok: summary.ok,
      targetedUsers: targetUserIds.length,
      summary,
      error: summary.error,
    },
    { status: summary.configured ? 200 : 503, headers: OPS_HEADERS }
  );
}
