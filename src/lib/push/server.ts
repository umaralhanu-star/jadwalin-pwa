import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface WebPushSendSummary {
  ok: boolean;
  configured: boolean;
  targetedSubscriptions: number;
  delivered: number;
  failed: number;
  pruned: number;
  error?: string;
}

let vapidInitialized = false;

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );
}

function ensureVapidConfigured(): boolean {
  if (!isWebPushConfigured()) return false;
  if (!vapidInitialized) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT?.trim() || "mailto:feedback@jadwalin.com",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
      process.env.VAPID_PRIVATE_KEY!.trim()
    );
    vapidInitialized = true;
  }
  return true;
}

/**
 * Sends a Web Push notification to all registered devices for the given user IDs.
 * Automatically prunes expired/revoked endpoints (HTTP 404 or 410 Gone) from Supabase.
 */
export async function sendPushToUsers(
  userIds: string[],
  payload: WebPushPayload
): Promise<WebPushSendSummary> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return {
      ok: true,
      configured: isWebPushConfigured(),
      targetedSubscriptions: 0,
      delivered: 0,
      failed: 0,
      pruned: 0,
    };
  }

  if (!ensureVapidConfigured()) {
    return {
      ok: false,
      configured: false,
      targetedSubscriptions: 0,
      delivered: 0,
      failed: 0,
      pruned: 0,
      error: "VAPID keys belum dikonfigurasi di server.",
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      ok: false,
      configured: true,
      targetedSubscriptions: 0,
      delivered: 0,
      failed: 0,
      pruned: 0,
      error: "SUPABASE_SECRET_KEY belum dikonfigurasi di server.",
    };
  }

  const { data: subs, error: fetchErr } = await admin
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", uniqueIds);

  if (fetchErr) {
    return {
      ok: false,
      configured: true,
      targetedSubscriptions: 0,
      delivered: 0,
      failed: 0,
      pruned: 0,
      error: fetchErr.message,
    };
  }

  const list = subs || [];
  if (list.length === 0) {
    return {
      ok: true,
      configured: true,
      targetedSubscriptions: 0,
      delivered: 0,
      failed: 0,
      pruned: 0,
    };
  }

  const serialized = JSON.stringify({
    title: payload.title.slice(0, 120),
    body: payload.body.slice(0, 260),
    url: payload.url || "/",
    tag: payload.tag || "jadwalin-general",
  });

  let delivered = 0;
  let failed = 0;
  const expiredIds: string[] = [];

  await Promise.all(
    list.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized,
          { TTL: 60 * 60 * 12 } // 12 hours delivery window
        );
        delivered += 1;
      } catch (err) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.push(sub.id);
        }
      }
    })
  );

  if (expiredIds.length > 0) {
    await admin
      .from("push_subscriptions")
      .delete()
      .in("id", expiredIds)
      .then(
        () => {},
        () => {}
      );
  }

  return {
    ok: delivered > 0 || failed === 0,
    configured: true,
    targetedSubscriptions: list.length,
    delivered,
    failed,
    pruned: expiredIds.length,
  };
}
