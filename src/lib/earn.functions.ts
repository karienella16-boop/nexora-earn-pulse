import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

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

/** A member may review a plan only for their own approved car-plan payment, once. */
export const submitPlanReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ paymentId: z.string().uuid(), rating: z.number().int().min(1).max(5), message: z.string().trim().max(600).default("") }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: pay } = await db.from("payments").select("id, user_id, kind, status, car_plan_id").eq("id", data.paymentId).maybeSingle();
    if (!pay || pay.user_id !== context.userId) throw new Error("Order not found");
    if (pay.kind !== "car_plan" || pay.status !== "approved") throw new Error("You can review a plan after its payment is approved");
    const { data: prof } = await db.from("profiles").select("first_name, last_name, avatar_url, account_status").eq("id", context.userId).maybeSingle();
    if (!prof || prof.account_status !== "active") throw new Error("Account not active");
    const name = `${prof.first_name ?? ""} ${(prof.last_name ?? "").slice(0, 1)}${prof.last_name ? "." : ""}`.trim() || "Nexora member";
    const { error } = await db.from("plan_reviews").insert({ user_id: context.userId, payment_id: pay.id, car_plan_id: pay.car_plan_id, rating: data.rating, message: data.message, display_name: name, avatar_url: prof.avatar_url });
    if (error) throw new Error(error.code === "23505" ? "You already reviewed this order" : "Unable to save review");
    return { ok: true };
  });

const planInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().max(80).default(""),
  category: z.enum(["car", "promotion"]),
  collection: z.string().trim().max(40).default(""),
  duration: z.string().trim().max(120).default(""),
  price: z.number().positive().max(100_000_000),
  rewardAmount: z.number().min(0).max(100_000_000),
  description: z.string().trim().max(1000).default(""),
  terms: z.string().trim().min(5).max(3000),
  eligibility: z.string().trim().max(500).default(""),
  imageUrl: z.string().trim().max(300).default(""),
  isFeatured: z.boolean(),
  isNew: z.boolean(),
  isPremium: z.boolean(),
  active: z.boolean(),
});

export const adminListEarnPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const [{ data: plans }, { data: pays }, { data: cols }] = await Promise.all([
      db.from("car_plans").select("*").order("sort_order"),
      db.from("payments").select("car_plan_id, status, reward_amount").eq("kind", "car_plan").limit(5000),
      db.from("plan_collections").select("*").order("sort_order"),
    ]);
    const stats: Record<string, { orders: number; approved: number; pending: number; rewards: number }> = {};
    for (const p of (pays ?? []) as { car_plan_id: string | null; status: string; reward_amount: number }[]) {
      if (!p.car_plan_id) continue;
      const s = (stats[p.car_plan_id] ??= { orders: 0, approved: 0, pending: 0, rewards: 0 });
      s.orders++;
      if (p.status === "approved") { s.approved++; s.rewards += Number(p.reward_amount); }
      if (p.status === "pending") s.pending++;
    }
    return { plans: (plans ?? []) as Database["public"]["Tables"]["car_plans"]["Row"][], stats, collections: (cols ?? []) as { id: string; slug: string; label: string }[] };
  });

export const adminSaveEarnPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => planInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const row = {
      name: data.name, brand: data.brand || null, category: data.category, collection: data.collection || null, duration: data.duration || null,
      price: data.price, reward_amount: data.rewardAmount, description: data.description || null, terms: data.terms,
      eligibility: data.eligibility || "Registered members with an active account", image_url: data.imageUrl || null,
      is_featured: data.isFeatured, is_new: data.isNew, is_premium: data.isPremium, active: data.active,
    };
    if (data.id) {
      const { data: prev } = await db.from("car_plans").select("*").eq("id", data.id).maybeSingle();
      if (!prev) throw new Error("Plan not found");
      const { error } = await db.from("car_plans").update(row).eq("id", data.id);
      if (error) throw new Error("Unable to update plan");
      await db.from("audit_logs").insert({ admin_id: context.userId, action: "earn_plan_updated", target: data.name, previous_value: prev, new_value: row });
    } else {
      const { data: last } = await db.from("car_plans").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("car_plans").insert({ ...row, image_key: "promo", sort_order: Number(last?.sort_order ?? 100) + 1 });
      if (error) throw new Error("Unable to create plan");
      await db.from("audit_logs").insert({ admin_id: context.userId, action: "earn_plan_created", target: data.name, new_value: row });
    }
    return { ok: true };
  });

export const adminSaveCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ label: z.string().trim().min(2).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const slug = data.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "collection";
    const { data: last } = await db.from("plan_collections").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { error } = await db.from("plan_collections").insert({ slug, label: data.label, sort_order: Number(last?.sort_order ?? 0) + 1 });
    if (error) throw new Error(error.code === "23505" ? "That category already exists" : "Unable to add category");
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "plan_collection_added", target: data.label });
    return { ok: true };
  });

export const adminDeleteCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: prev } = await db.from("plan_collections").select("slug, label").eq("id", data.id).maybeSingle();
    if (!prev) throw new Error("Category not found");
    await db.from("car_plans").update({ collection: null }).eq("collection", prev.slug);
    await db.from("plan_collections").delete().eq("id", data.id);
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "plan_collection_removed", target: prev.label });
    return { ok: true };
  });

export const adminListReviews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("plan_reviews").select("id, rating, message, display_name, hidden, created_at, car_plans(name)").order("created_at", { ascending: false }).limit(200);
    return (data ?? []) as { id: string; rating: number; message: string; display_name: string; hidden: boolean; created_at: string; car_plans: { name: string } | null }[];
  });

/** Hiding only removes the text from view; the star rating keeps counting. */
export const adminSetReviewHidden = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), hidden: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { error } = await db.from("plan_reviews").update({ hidden: data.hidden }).eq("id", data.id);
    if (error) throw new Error("Unable to update review");
    await db.from("audit_logs").insert({ admin_id: context.userId, action: data.hidden ? "review_hidden" : "review_restored", target: data.id });
    return { ok: true };
  });
