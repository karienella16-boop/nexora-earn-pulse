import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = any;

async function assertAdmin(context: { supabase: AnyClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" as const });
  if (error || !data) throw new Error("Administrator access required");
}

async function admin(): Promise<AnyClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as AnyClient;
}

export type ChatMsg = { id: string; sender: "user" | "admin"; body: string; created_at: string; read_at: string | null; is_auto: boolean };

const INTRO = "Hello! 👋 My name is Ella, and I’m a customer support representative at Nexora Earn. May I know the purpose of your message so I can assist you? I’m here to help you with any questions or concerns you may have. 😊";

/* ---------- Member live chat ---------- */

export const markChatRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    await db.from("chat_messages").update({ read_at: new Date().toISOString() }).eq("user_id", context.userId).eq("sender", "admin").is("read_at", null);
    return { ok: true };
  });

export const getMyChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("chat_messages")
      .select("id, sender, body, created_at, read_at, is_auto")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: true })
      .limit(200);
    return (data ?? []) as ChatMsg[];
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ body: z.string().trim().min(1).max(2000) }).parse(data))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: me } = await db.from("profiles").select("account_status").eq("id", context.userId).maybeSingle();
    if (me && me.account_status !== "active") throw new Error("Your account is not active. Please contact support.");
    // Basic flood protection: max 10 messages per minute.
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("sender", "user").gte("created_at", since);
    if ((count ?? 0) >= 10) throw new Error("You are sending messages too fast. Please wait a moment.");

    const { data: row, error } = await db.from("chat_messages").insert({ user_id: context.userId, sender: "user", body: data.body }).select("id").single();
    if (error) throw new Error("Unable to send your message");

    // Ella's introduction: sent once per conversation (unique index guarantees no duplicates).
    const { count: introCount } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("is_auto", true);
    if (!introCount) {
      await db.from("chat_messages").insert({ user_id: context.userId, sender: "admin", body: INTRO, is_auto: true, created_at: new Date(Date.now() + 1000).toISOString() });
    }

    const { notifyAdminByEmail } = await import("./email-notify.server");
    await notifyAdminByEmail({
      toggleKey: "admin_email_live_chat",
      notificationType: "live_chat_message",
      relatedType: "account",
      relatedId: row.id,
      userId: context.userId,
      subject: "💬 Nexora — New Live Chat Message",
      heading: "New live chat message",
      intro: `Message: "${data.body.slice(0, 500)}"`,
      status: "Awaiting reply",
      reviewPath: `/admin/support?chat=${context.userId}`,
      reviewLabel: "Reply in the Admin Panel",
    });
    return { ok: true };
  });

/* ---------- Admin live chat ---------- */

export const adminListChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("chat_messages").select("user_id, sender, body, created_at, read_at").order("created_at", { ascending: false }).limit(1000);
    const threads = new Map<string, { user_id: string; last: string; last_at: string; unread: number }>();
    for (const m of (data ?? []) as any[]) {
      const t = threads.get(m.user_id) ?? { user_id: m.user_id, last: m.body, last_at: m.created_at, unread: 0 };
      if (m.sender === "user" && !m.read_at) t.unread += 1;
      threads.set(m.user_id, t);
    }
    const ids = [...threads.keys()];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id, first_name, last_name").in("id", ids) : { data: [] };
    return [...threads.values()].map((t) => {
      const p = (profiles ?? []).find((x: any) => x.id === t.user_id);
      return { ...t, name: p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "Member" : "Member" };
    });
  });

export const adminGetChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    await db.from("chat_messages").update({ read_at: new Date().toISOString() }).eq("user_id", data.userId).eq("sender", "user").is("read_at", null);
    const { data: rows } = await db.from("chat_messages").select("id, sender, body, created_at, read_at, is_auto").eq("user_id", data.userId).order("created_at", { ascending: true }).limit(300);
    const { data: u } = await db.auth.admin.getUserById(data.userId);
    return { messages: (rows ?? []) as ChatMsg[], email: u?.user?.email ?? "" };
  });

export const adminReplyChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid(), body: z.string().trim().min(1).max(2000) }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: row, error } = await db.from("chat_messages").insert({ user_id: data.userId, sender: "admin", body: data.body, admin_id: context.userId }).select("id").single();
    if (error) throw new Error("Unable to send reply");
    await db.from("notifications").insert({ user_id: data.userId, title: "Support replied", message: data.body.slice(0, 200), type: "info" });
    const { data: profile } = await db.from("profiles").select("first_name").eq("id", data.userId).maybeSingle();
    const { notifyMemberByEmail } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId: data.userId,
      templateName: "chat-reply",
      notificationType: "live_chat_reply",
      relatedType: "account",
      relatedId: row.id,
      templateData: { name: profile?.first_name ?? "", message: data.body },
    });
    return { ok: true };
  });

/* ---------- Admin car plan pricing ---------- */

export const adminListCarPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("car_plans").select("id, name, price, reward_amount, active, sort_order").order("sort_order");
    return (data ?? []) as { id: string; name: string; price: number; reward_amount: number; active: boolean }[];
  });

export const adminUpdateCarPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid(), price: z.number().positive().max(100_000_000), rewardAmount: z.number().min(0).max(100_000_000) }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: prev } = await db.from("car_plans").select("price, reward_amount, name").eq("id", data.id).maybeSingle();
    if (!prev) throw new Error("Plan not found");
    const { error } = await db.from("car_plans").update({ price: data.price, reward_amount: data.rewardAmount }).eq("id", data.id);
    if (error) throw new Error("Unable to update plan");
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "car_plan_updated", target: prev.name, previous_value: { price: prev.price, reward_amount: prev.reward_amount }, new_value: { price: data.price, reward_amount: data.rewardAmount } });
    return { ok: true };
  });
