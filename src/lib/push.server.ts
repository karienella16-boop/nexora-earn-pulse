// Server-only web push sender. Never import this from client-reachable module scope.
import { ApplicationServerKeys, generatePushHTTPRequest } from "webpush-webcrypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type AdminPushKind = "new_payment" | "new_withdrawal" | "new_registration" | "system_alert";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

type SubscriptionRow = {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

async function serverKeys() {
  const publicKey = process.env["VAPID_PUBLIC_KEY"];
  const privateKey = process.env["VAPID_PRIVATE_KEY"];
  if (!publicKey || !privateKey) return null;
  return ApplicationServerKeys.fromJSON({ publicKey, privateKey });
}

export function vapidPublicKey() {
  return process.env["VAPID_PUBLIC_KEY"] ?? "";
}

/** Delivers one payload to the given subscriptions, retiring dead endpoints. */
export async function deliverToSubscriptions(subscriptions: SubscriptionRow[], payload: PushPayload) {
  if (!subscriptions.length) return { sent: 0, failed: 0, retired: 0 };
  const keys = await serverKeys();
  if (!keys) {
    console.error("[push] VAPID keys are not configured");
    return { sent: 0, failed: subscriptions.length, retired: 0 };
  }
  const contact = process.env["VAPID_SUBJECT"] || "mailto:admin@nexora.app";
  const admin = supabaseAdmin as any;

  let sent = 0;
  let failed = 0;
  let retired = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        const { headers, body, endpoint } = await generatePushHTTPRequest({
          applicationServerKeys: keys,
          payload: JSON.stringify(payload),
          target: {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          adminContact: contact,
          ttl: 86400,
          urgency: "high",
        });

        const response = await fetch(endpoint, { method: "POST", headers, body });

        if (response.status === 404 || response.status === 410) {
          await admin.from("admin_push_subscriptions").update({ active: false }).eq("id", subscription.id);
          failed += 1;
          retired += 1;
          return;
        }
        if (!response.ok) {
          console.error(`[push] delivery failed (${response.status})`);
          failed += 1;
          return;
        }
        sent += 1;
        await admin.from("admin_push_subscriptions").update({ last_used_at: new Date().toISOString() }).eq("id", subscription.id);
      } catch (error) {
        console.error("[push] delivery error", error);
        failed += 1;
      }
    }),
  );

  return { sent, failed, retired };
}

/** Sends a payload to every admin device that still wants this notification type. */
export async function sendAdminPush(kind: AdminPushKind, payload: PushPayload) {
  try {
    const admin = supabaseAdmin as any;
    const { data: roles } = await admin.from("user_roles").select("user_id").eq("role", "admin");
    const adminIds: string[] = Array.from(new Set((roles ?? []).map((row: any) => row.user_id as string)));
    if (!adminIds.length) return { sent: 0, failed: 0, retired: 0 };

    const { data: prefs } = await admin
      .from("admin_notification_prefs")
      .select("admin_user_id, new_payment, new_withdrawal, new_registration, system_alert")
      .in("admin_user_id", adminIds);

    const muted = new Set(
      (prefs ?? []).filter((row: any) => row[kind] === false).map((row: any) => row.admin_user_id as string),
    );
    const targets = adminIds.filter((id) => !muted.has(id));
    if (!targets.length) return { sent: 0, failed: 0, retired: 0 };

    const { data: subscriptions } = await admin
      .from("admin_push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("admin_user_id", targets)
      .eq("active", true);

    return await deliverToSubscriptions((subscriptions ?? []) as SubscriptionRow[], payload);
  } catch (error) {
    // Notifications must never break the member action that triggered them.
    console.error("[push] sendAdminPush failed", error);
    return { sent: 0, failed: 0, retired: 0 };
  }
}
