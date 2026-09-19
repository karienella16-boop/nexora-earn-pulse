import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type AnyClient = any;

async function assertAdmin(context: { supabase: AnyClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" as const });
  if (error || !data) throw new Error("Administrator access required");
}

/** Public VAPID key only — the private key never leaves the server. */
export const getPushPublicKey = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { vapidPublicKey } = await import("./push.server");
    return { publicKey: vapidPublicKey() };
  });

const subscriptionInput = z.object({
  endpoint: z.string().url().max(1000),
  p256dh: z.string().min(10).max(400),
  auth: z.string().min(4).max(200),
  deviceName: z.string().trim().max(120).optional(),
  platform: z.string().trim().max(120).optional(),
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => subscriptionInput.parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: raw } = await import("@/integrations/supabase/client.server");
    const admin = raw as AnyClient;
    const { data: row, error } = await admin
      .from("admin_push_subscriptions")
      .upsert(
        {
          admin_user_id: context.userId,
          endpoint: data.endpoint,
          p256dh: data.p256dh,
          auth: data.auth,
          device_name: data.deviceName ?? "Admin device",
          platform: data.platform ?? null,
          active: true,
          last_used_at: new Date().toISOString(),
        },
        { onConflict: "admin_user_id,endpoint" },
      )
      .select("id, device_name, platform, created_at, last_used_at, active")
      .single();
    if (error) throw new Error("Unable to register this device for notifications");
    return row;
  });

export const listPushDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data } = await context.supabase
      .from("admin_push_subscriptions")
      .select("id, device_name, platform, active, created_at, last_used_at")
      .eq("admin_user_id", context.userId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const removePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    await context.supabase
      .from("admin_push_subscriptions")
      .delete()
      .eq("id", data.id)
      .eq("admin_user_id", context.userId);
    return { ok: true };
  });

export const getNotificationPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data } = await context.supabase
      .from("admin_notification_prefs")
      .select("new_payment, new_withdrawal, new_registration, system_alert")
      .eq("admin_user_id", context.userId)
      .maybeSingle();
    return {
      new_payment: data?.new_payment ?? true,
      new_withdrawal: data?.new_withdrawal ?? true,
      new_registration: data?.new_registration ?? true,
      system_alert: data?.system_alert ?? true,
    };
  });

export const saveNotificationPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        new_payment: z.boolean(),
        new_withdrawal: z.boolean(),
        new_registration: z.boolean(),
        system_alert: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { error } = await context.supabase
      .from("admin_notification_prefs")
      .upsert({ admin_user_id: context.userId, ...data }, { onConflict: "admin_user_id" });
    if (error) throw new Error("Unable to save your notification settings");
    return data;
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: raw } = await import("@/integrations/supabase/client.server");
    const admin = raw as AnyClient;
    const { data: subscriptions } = await admin
      .from("admin_push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("admin_user_id", context.userId)
      .eq("active", true);
    if (!subscriptions?.length) throw new Error("No active device is registered yet");
    const { deliverToSubscriptions } = await import("./push.server");
    return deliverToSubscriptions(subscriptions, {
      title: "🔔 Nexora Earnings",
      body: "Admin push notifications are working correctly.",
      url: "/admin/dashboard",
      tag: "nexora-test",
    });
  });

/** Called right after a member finishes signing up. Server verifies the account is genuinely new. */
export const announceRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("first_name, country, created_at")
      .eq("id", context.userId)
      .maybeSingle();
    if (!profile) return { ok: false };
    const age = Date.now() - new Date(profile.created_at as string).getTime();
    if (age > 10 * 60 * 1000) return { ok: false };
    const { sendAdminPush } = await import("./push.server");
    await sendAdminPush("new_registration", {
      title: "🔔 New user registered",
      body: `${profile.first_name || "A new member"}${profile.country ? ` from ${profile.country}` : ""} just created an account.`,
      url: "/admin/users",
      tag: `user-${context.userId}`,
    });

    // Welcome email to the member and an activity alert to the admin address.
    const { notifyMemberByEmail, notifyAdminByEmail } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId: context.userId,
      templateName: "account-created",
      notificationType: "account_created",
      relatedType: "account",
      relatedId: context.userId,
      templateData: { name: (profile.first_name as string | null)?.trim() || "" },
    });
    await notifyAdminByEmail({
      toggleKey: "admin_email_new_registration",
      notificationType: "admin_new_registration",
      relatedType: "account",
      relatedId: context.userId,
      userId: context.userId,
      subject: "Nexora Earn — New Account Created",
      heading: "New account registration",
      intro: "A new member just created a Nexora Earn account.",
      uploadType: "Account registration",
      status: "Active",
      reviewPath: "/admin/users",
      reviewLabel: "Open members",
    });
    return { ok: true };
  });
