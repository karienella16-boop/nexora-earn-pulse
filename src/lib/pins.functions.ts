import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pinPackageInput, pinPurchaseInput, pinReviewInput } from "./pins.schema";

async function active(context: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("is_account_active", { _user_id: context.userId });
  if (error || !data) throw new Error("Your account does not have access to PIN purchases");
}
async function admin(context: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }) {
  await active(context);
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (error || !data) throw new Error("Administrator access required");
}

export const getPinHistory = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await active(context);
  const [pkg, purchases, pins] = await Promise.all([
    context.supabase.from("pin_packages").select("*").eq("id", 1).single(),
    context.supabase.from("pin_purchases").select("*").eq("user_id", context.userId).order("created_at", { ascending: false }),
    context.supabase.from("purchase_pins").select("id, code, purchase_id, status, issued_at, used_at").eq("user_id", context.userId),
  ]);
  if (pkg.error || purchases.error || pins.error) throw new Error("Unable to load PIN purchases. Please try again.");
  return { package: pkg.data, purchases: purchases.data, pins: pins.data };
});

export const submitPinPurchase = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data) => pinPurchaseInput.parse(data)).handler(async ({ context, data }) => {
  await active(context);
  if (!data.receiptPath.startsWith(`${context.userId}/`)) throw new Error("Invalid payment receipt");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: purchase, error } = await supabaseAdmin.rpc("submit_pin_purchase", { _id: data.id, _user_id: context.userId, _method_id: data.paymentMethodId, _receipt_path: data.receiptPath, _expected_price: data.expectedPrice });
  if (error || !purchase) throw new Error(error?.message ?? "Unable to save your PIN purchase");
  const { data: row } = await context.supabase.from("pin_purchases").select("*").eq("id", data.id).single();
  if (!row) throw new Error("Unable to retrieve your saved purchase");
  const { data: method } = await context.supabase.from("payment_methods").select("name").eq("id", row.payment_method_id).maybeSingle();
  const { notifyAdminByEmail, notifyMemberByEmail, naira } = await import("./email-notify.server");
  const { data: member } = await context.supabase.from("profiles").select("first_name").eq("id", context.userId).maybeSingle();
  const { sendAdminPush } = await import("./push.server");
  await Promise.allSettled([
    notifyAdminByEmail({ toggleKey: "admin_email_new_payment", notificationType: "admin_pin_payment", relatedType: "payment", relatedId: row.id, userId: context.userId, subject: "🔔 Nexora — New Payment Receipt", heading: "New PIN Payment Receipt", intro: "A member submitted a receipt for a PIN purchase. Confirm the payment before issuing a PIN.", amount: naira(row.amount), method: method?.name ?? "Bank transfer", requestId: row.reference, status: row.status, reviewPath: `/admin/pins?purchase=${row.id}`, reviewLabel: "Review PIN purchase" }),
    notifyMemberByEmail({ userId: context.userId, templateName: "payment-status", notificationType: "pin_receipt_received", relatedType: "payment", relatedId: row.id, templateData: { name: member?.first_name ?? "", status: "received", amount: naira(row.amount), reference: row.reference, method: method?.name ?? "Bank transfer", kindLabel: "Nexora PIN / Code purchase" } }),
    row.status === "pending" ? sendAdminPush("new_payment", { title: "🔔 Nexora Earnings", body: `New PIN Payment Receipt\n${member?.first_name || "A member"} submitted ${naira(row.amount)}.\n${method?.name ?? "Bank transfer"}\nStatus: Pending\nTap to review.`, url: `/admin/pins?purchase=${row.id}`, tag: `pin-${row.id}` }) : Promise.resolve(),
  ]);
  return row;
});

export const adminListPins = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await admin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [pkg, purchases, pins] = await Promise.all([
    supabaseAdmin.from("pin_packages").select("*").eq("id", 1).single(),
    supabaseAdmin.from("pin_purchases").select("*").order("created_at", { ascending: false }),
    supabaseAdmin.from("purchase_pins").select("*").order("created_at", { ascending: false }),
  ]);
  if (pkg.error || purchases.error || pins.error) throw new Error("Unable to load PIN management");
  const ids = [...new Set(purchases.data.map((row) => row.user_id))];
  const members = await Promise.all(ids.map(async (id) => {
    const [profile, auth] = await Promise.all([supabaseAdmin.from("profiles").select("first_name, last_name, phone").eq("id", id).maybeSingle(), supabaseAdmin.auth.admin.getUserById(id)]);
    return { id, name: `${profile.data?.first_name ?? ""} ${profile.data?.last_name ?? ""}`.trim(), phone: profile.data?.phone ?? "", email: auth.data.user?.email ?? "" };
  }));
  return { package: pkg.data, purchases: purchases.data.map((row) => ({ ...row, member: members.find((member) => member.id === row.user_id) })), pins: pins.data };
});

export const adminReviewPin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data) => pinReviewInput.parse(data)).handler(async ({ context, data }) => {
  await admin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("review_pin_purchase", { _id: data.id, _decision: data.decision, _reason: data.reason, _admin_id: context.userId });
  if (error) throw new Error(error.message);
  const { data: purchase } = await supabaseAdmin.from("pin_purchases").select("*").eq("id", data.id).single();
  if (purchase) {
    const { data: member } = await supabaseAdmin.from("profiles").select("first_name").eq("id", purchase.user_id).maybeSingle();
    const { notifyMemberByEmail, naira } = await import("./email-notify.server");
    await Promise.allSettled([notifyMemberByEmail({ userId: purchase.user_id, templateName: "payment-status", notificationType: `pin_payment_${data.decision}`, relatedType: "payment", relatedId: purchase.id, templateData: { name: member?.first_name ?? "", status: data.decision, amount: naira(purchase.amount), reference: purchase.reference, kindLabel: "Nexora PIN / Code purchase", reason: purchase.rejection_reason } })]);
  }
  return { ok: true };
});

export const adminSavePinPackage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data) => pinPackageInput.parse(data)).handler(async ({ context, data }) => {
  await admin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("pin_packages").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) throw new Error("Unable to save PIN package");
  await supabaseAdmin.from("audit_logs").insert({ admin_id: context.userId, action: "pin_package_updated", target: "pin_packages:1", new_value: data });
  return { ok: true };
});

export const adminCreatePin = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data) => z.object({ code: z.string().trim().max(80).default("") }).parse(data)).handler(async ({ context, data }) => {
  await admin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const code = data.code.toUpperCase() || `NX-${crypto.randomUUID().replaceAll("-", "").toUpperCase()}`;
  if (code.length < 6 || !/^[A-Z0-9-]+$/.test(code)) throw new Error("Use at least six letters, digits or hyphens for a PIN");
  const { data: existingCode } = await supabaseAdmin.from("withdrawal_codes").select("id").ilike("code", code).maybeSingle();
  if (existingCode) throw new Error("This PIN already exists as a Nexora Code");
  const { data: pin, error } = await supabaseAdmin.from("purchase_pins").insert({ code, created_by: context.userId }).select("id").single();
  if (error || !pin) throw new Error(error?.code === "23505" ? "This PIN already exists" : "Unable to create PIN");
  await supabaseAdmin.from("audit_logs").insert({ admin_id: context.userId, action: "pin_created", target: pin.id });
  return { ok: true };
});

export const adminSetPinStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((data) => z.object({ id: z.string().uuid(), status: z.enum(["active", "disabled", "used", "available"]) }).parse(data)).handler(async ({ context, data }) => {
  await admin(context);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: pin } = await supabaseAdmin.from("purchase_pins").select("*").eq("id", data.id).single();
  if (!pin) throw new Error("PIN not found");
  if (pin.purchase_id) {
    const { data: purchase } = await supabaseAdmin.from("pin_purchases").select("status").eq("id", pin.purchase_id).single();
    if (purchase?.status !== "approved" || data.status === "available") throw new Error("An issued PIN requires an approved payment");
  } else if (data.status !== "available" && data.status !== "disabled") throw new Error("Confirm a PIN purchase before activation or usage");
  const { data: updated, error } = await supabaseAdmin.from("purchase_pins").update({ status: data.status, used_at: data.status === "used" ? new Date().toISOString() : pin.used_at, updated_at: new Date().toISOString() }).eq("id", data.id).eq("status", pin.status).select("id").maybeSingle();
  if (error || !updated) throw new Error("PIN changed. Refresh and try again.");
  await supabaseAdmin.from("audit_logs").insert({ admin_id: context.userId, action: "pin_status_updated", target: pin.id, previous_value: { status: pin.status }, new_value: { status: data.status } });
  return { ok: true };
});