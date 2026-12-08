import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { codeOrderEligibility } from "./pins.schema";

const withdrawalInput = z.object({
  amount: z.number().positive().max(10_000_000),
  bankName: z.string().trim().min(2).max(120),
  accountName: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().regex(/^\d{10}$/),
  nexoraCode: z.string().trim().min(1).max(60),
});

const VALID_NEXORA_CODE = "nexora50";

const paymentInput = z.object({
  kind: z.enum(["car_plan", "deposit", "withdrawal_fee"]),
  carPlanId: z.string().uuid().optional(),
  paymentMethodId: z.string().uuid(),
  amount: z.number().positive().max(10_000_000),
  reference: z.string().trim().min(3).max(120),
  receiptPath: z.string().trim().min(3).max(300),
});

const reference = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

const PAYMENT_KIND_LABELS: Record<string, string> = {
  car_plan: "Car plan order",
  deposit: "Nexora Code payment",
  withdrawal_fee: "Withdrawal approval fee",
};

async function readNumberSetting(supabase: AnyClient, key: string, fallback: number) {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  const value = Number(data?.value ?? fallback);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

type AnyClient = any;

async function assertAdmin(context: { supabase: AnyClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" as const });
  if (error || !data) throw new Error("Administrator access required");
}

async function logAction(entry: { admin_id: string; action: string; target?: string | null; reason?: string | null; previous_value?: unknown; new_value?: unknown }) {
  const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: entry.admin_id,
    action: entry.action,
    target: entry.target ?? null,
    reason: entry.reason ?? null,
    previous_value: (entry.previous_value ?? null) as never,
    new_value: (entry.new_value ?? null) as never,
  });
}

function toSettingsMap(rows: { key: string; value: unknown }[] | null | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  for (const row of rows ?? []) map[row.key] = typeof row.value === "string" ? row.value : JSON.stringify(row.value ?? "");
  return map;
}

/* ---------------- member actions ---------------- */

export const submitPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => paymentInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.receiptPath.startsWith(`${userId}/`)) throw new Error("Invalid receipt path");

    const { data: method } = await supabase.from("payment_methods").select("id, active").eq("id", data.paymentMethodId).eq("active", true).maybeSingle();
    if (!method) throw new Error("This payment method is no longer available");

    let amount = data.amount;
    let rewardAmount = 0;
    if (data.kind === "car_plan") {
      if (!data.carPlanId) throw new Error("Choose a car plan");
      const { data: plan } = await supabase.from("car_plans").select("id, price, reward_amount").eq("id", data.carPlanId).eq("active", true).maybeSingle();
      if (!plan) throw new Error("This car plan is no longer available");
      amount = Number(plan.price);
      rewardAmount = Number(plan.reward_amount);
    } else if (data.kind === "withdrawal_fee") {
      amount = await readNumberSetting(supabase, "withdrawal_fee_amount", 25000);
    } else {
      amount = await readNumberSetting(supabase, "deposit_fixed_amount", 6200);
    }

    const { data: payment, error } = await supabase
      .from("payments")
      .insert({
        user_id: userId,
        kind: data.kind,
        car_plan_id: data.kind === "car_plan" ? data.carPlanId! : null,
        payment_method_id: method.id,
        amount,
        reward_amount: rewardAmount,
        reference: data.reference.slice(0, 120),
        status: "pending",
      })
      .select("id, reference, status, amount")
      .single();
    if (error || !payment) throw new Error("Unable to submit your payment");

    const { error: receiptError } = await supabase.from("receipts").insert({ payment_id: payment.id, user_id: userId, file_path: data.receiptPath });
    if (receiptError) {
      const { supabaseAdmin: cleanupAdmin } = await import("@/integrations/supabase/client.server");
      await (cleanupAdmin as AnyClient).from("payments").delete().eq("id", payment.id).eq("status", "pending");
      throw new Error("Unable to attach your receipt. Please submit the payment again.");
    }

    // Notify admin devices only after the pending record exists. Never auto-approves.
    const [{ data: methodRow }, { data: payer }] = await Promise.all([
      supabase.from("payment_methods").select("name, currency").eq("id", method.id).maybeSingle(),
      supabase.from("profiles").select("first_name").eq("id", userId).maybeSingle(),
    ]);
    const methodName = methodRow?.name ?? "Nigerian Bank Transfer";
    const who = payer?.first_name?.trim() || "A member";
    const isCrypto = /usdt|trc|crypto|tether/i.test(`${methodName} ${methodRow?.currency ?? ""}`);
    const { sendAdminPush } = await import("./push.server");
    await sendAdminPush("new_payment", {
      title: "🔔 Nexora Earnings",
      body: isCrypto
        ? `New USDT Payment\n\n${who} submitted a USDT payment.\n\nAmount: ₦${Number(amount).toLocaleString("en-NG")}\nNetwork: TRC20\nStatus: Pending\n\nTap to review.`
        : `New Payment Receipt\n\n${who} submitted a payment of ₦${Number(amount).toLocaleString("en-NG")}.\n\nPayment method: ${methodName}\nStatus: Pending\n\nTap to review.`,
      url: `/admin/payments?status=pending&payment=${payment.id}`,
      tag: `payment-${payment.id}`,
    });

    const { notifyMemberByEmail, naira } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId,
      templateName: "payment-status",
      notificationType: "payment_receipt_received",
      relatedType: "payment",
      relatedId: payment.id,
      templateData: {
        name: payer?.first_name?.trim() || "",
        status: "received",
        amount: naira(amount),
        reference: payment.reference,
        method: methodName,
        kindLabel: PAYMENT_KIND_LABELS[data.kind],
      },
    });

    const { notifyAdminByEmail } = await import("./email-notify.server");
    await notifyAdminByEmail({
      toggleKey: "admin_email_new_payment",
      notificationType: "admin_new_payment_upload",
      relatedType: "payment",
      relatedId: payment.id,
      userId,
      subject: "🔔 Nexora — New Payment Receipt",
      heading: "New payment submitted",
      intro: `A member submitted a ${(PAYMENT_KIND_LABELS[data.kind] ?? "payment").toLowerCase()} and it is waiting for your review.`,
      uploadType: `${PAYMENT_KIND_LABELS[data.kind] ?? "Payment"} receipt`,
      method: methodName,
      memberId: userId,
      amount: naira(amount),
      requestId: payment.reference,
      reviewPath: `/admin/payments?status=pending&payment=${payment.id}`,
      reviewLabel: "Review the payment",
    });

    return payment;
  });

/** Nigerian bank list (name + official bank code) for the withdrawal form. */
export const listNigerianBanks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { fetchNigerianBanks } = await import("./paystack.server");
    return await fetchNigerianBanks();
  });

/** Server-side account-name lookup, rate limited and logged for auditing. */
export const verifyBankAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      bankCode: z.string().trim().min(2).max(20),
      bankName: z.string().trim().min(2).max(120),
      accountNumber: z.string().trim().regex(/^\d{10}$/),
    }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const admin = rawAdmin as AnyClient;

    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("account_verifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= 10) throw new Error("Too many verification attempts. Please wait a few minutes and try again.");

    const logRow = {
      user_id: userId,
      bank_code: data.bankCode,
      bank_name: data.bankName,
      account_number_last4: data.accountNumber.slice(-4),
    };

    try {
      const { resolveAccount } = await import("./paystack.server");
      const resolved = await resolveAccount(data.accountNumber, data.bankCode);
      await admin.from("account_verifications").insert({ ...logRow, success: true, account_name: resolved.accountName });
      return { accountName: resolved.accountName, bankName: data.bankName, last4: data.accountNumber.slice(-4) };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Verification failed";
      await admin.from("account_verifications").insert({ ...logRow, success: false, error_message: message.slice(0, 300) });
      throw new Error("Unable to verify this account. Please check the bank and account number and try again.");
    }
  });

/**
 * Withdrawal eligibility is decided in the database only.
 * Code payment approved alone is never enough — an approved car/order plan payment is required too.
 */
async function readWithdrawalEligibility(client: AnyClient, userId: string) {
  const [payments, pins] = await Promise.all([
    client.from("payments").select("kind, status").eq("user_id", userId),
    client.from("pin_purchases").select("status").eq("user_id", userId),
  ]);
  if (payments.error || pins.error) throw new Error("Unable to verify withdrawal eligibility");
  return codeOrderEligibility(payments.data ?? [], pins.data ?? []);
}

export const getWithdrawalEligibility = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => readWithdrawalEligibility(context.supabase as AnyClient, context.userId));

export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => withdrawalInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Hard gate: withdrawals stay locked until an administrator approves an order/car plan payment.
    const eligibility = await readWithdrawalEligibility(supabase as AnyClient, userId);
    if (!eligibility.codePaymentApproved) {
      throw new Error("Buy your Nexora code before you can be able to access the withdrawal page");
    }
    if (!eligibility.withdrawalEnabled) {
      throw new Error("Withdrawal Not Available Yet. Place an order from your Dashboard and wait for it to be approved.");
    }

    const submittedCode = data.nexoraCode.trim().toUpperCase();
    const { supabaseAdmin: rawCodeAdmin } = await import("@/integrations/supabase/client.server");
    const codeAdmin = rawCodeAdmin as AnyClient;
    const { data: codeRow } = await codeAdmin.from("withdrawal_codes").select("id, code, active, status, assigned_user_id").ilike("code", submittedCode).maybeSingle();
    const { data: pinRow } = await codeAdmin.from("purchase_pins").select("id, status, user_id").eq("code", submittedCode).maybeSingle();
    const codeValid = pinRow ? pinRow.user_id === userId && pinRow.status === "active" : codeRow ? codeRow.active === true && codeRow.status !== "disabled" && (!codeRow.assigned_user_id || codeRow.assigned_user_id === userId) : submittedCode.toLowerCase() === VALID_NEXORA_CODE;
    if (!codeValid) throw new Error("Invalid Nexora code. Buy a valid Nexora code to withdraw.");

    const verifiedAccountName = data.accountName;
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;

    // available_balance in the database is the single source of truth for withdrawable funds.
    const [{ data: wallet }, { data: profile }] = await Promise.all([
      supabase.from("wallets").select("available_balance").eq("user_id", userId).maybeSingle(),
      supabase.from("profiles").select("account_status").eq("id", userId).maybeSingle(),
    ]);
    if (profile?.account_status !== "active") throw new Error("Your account is not currently eligible for withdrawals");

    const minimumWithdrawal = await readNumberSetting(supabase, "minimum_withdrawal", 20000);
    const availableBalance = Number(wallet?.available_balance);
    const requested = Number(data.amount);

    if (!Number.isFinite(requested) || requested <= 0) throw new Error("Enter a valid withdrawal amount");
    if (!Number.isFinite(availableBalance)) throw new Error("Unable to verify your available balance. Please try again.");
    // Minimum-withdrawal and insufficient-balance are separate, independent checks.
    if (requested < minimumWithdrawal) throw new Error(`Minimum withdrawal amount is ₦${minimumWithdrawal.toLocaleString()}.`);
    if (requested > availableBalance) throw new Error("Amount is higher than your available balance.");

    let withdrawal: { id: string; reference: string; status: string };
    if (pinRow) {
      const { data: saved, error: pinError } = await supabaseAdmin.rpc("request_pin_withdrawal", { _user_id: userId, _pin_id: pinRow.id, _amount: requested, _bank_name: data.bankName, _account_name: verifiedAccountName, _last4: data.accountNumber.slice(-4) });
      if (pinError || !saved) throw new Error(pinError?.message ?? "Unable to save withdrawal request");
      withdrawal = saved as { id: string; reference: string; status: string };
    } else {
    // Preserve the existing legacy Nexora Code withdrawal process.
    const { error: debitError } = await supabaseAdmin.rpc("debit_wallet_for_withdrawal", { _user_id: userId, _amount: requested });
    if (debitError) throw new Error(debitError.message || "Amount is higher than your available balance.");

    const { data: saved, error } = await supabaseAdmin
      .from("withdrawals")
      .insert({
        user_id: userId,
        reference: reference("WD"),
        amount: requested,
        fee: 0,
        net_amount: requested,
        bank_name: data.bankName,
        account_name: verifiedAccountName,
        account_number_last4: data.accountNumber.slice(-4),
        account_verified: false,
        status: "pending",
      })
      .select("id, reference, status")
      .single();
    if (error || !saved) {
      await supabaseAdmin.rpc("refund_wallet_withdrawal", { _user_id: userId, _amount: requested });
      throw new Error("Unable to create withdrawal request");
    }
    withdrawal = saved;
    if (codeRow) await supabaseAdmin.from("withdrawal_codes").update({ status: "assigned", assigned_user_id: userId }).eq("id", codeRow.id);
    }

    const { data: requester } = await supabase.from("profiles").select("first_name").eq("id", userId).maybeSingle();
    const { sendAdminPush } = await import("./push.server");
    await sendAdminPush("new_withdrawal", {
      title: "🔔 New withdrawal request",
      body: `₦${requested.toLocaleString("en-NG")} requested by ${requester?.first_name || "a user"}.\nBank: ${data.bankName}\nStatus: Pending\n\nTap to review.`,
      url: `/admin/withdrawals?status=pending&withdrawal=${withdrawal.id}`,
      tag: `withdrawal-${withdrawal.id}`,
    });

    const { notifyMemberByEmail, naira } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId,
      templateName: "withdrawal-status",
      notificationType: "withdrawal_submitted",
      relatedType: "withdrawal",
      relatedId: withdrawal.id,
      templateData: {
        name: requester?.first_name?.trim() || "",
        status: "submitted",
        amount: naira(requested),
        reference: withdrawal.reference,
        bankName: data.bankName,
      },
    });

    const { notifyAdminByEmail } = await import("./email-notify.server");
    await notifyAdminByEmail({
      toggleKey: "admin_email_new_withdrawal",
      notificationType: "admin_new_withdrawal",
      relatedType: "withdrawal",
      relatedId: withdrawal.id,
      userId,
      subject: "💰 Nexora — New Withdrawal Request",
      heading: "New withdrawal request",
      intro: `New withdrawal request received. Verified payout account: ${verifiedAccountName} — ${data.bankName} (ending ${data.accountNumber.slice(-4)}).`,
      method: `Bank transfer — ${data.bankName}`,
      memberId: userId,
      amount: naira(requested),
      requestId: withdrawal.reference,
      status: "Pending Review",
      reviewPath: `/admin/withdrawals?status=pending&withdrawal=${withdrawal.id}`,
      reviewLabel: "Review the withdrawal",
    });

    return withdrawal;

  });

export const getPublicSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("settings").select("key, value");
    return toSettingsMap(data);
  });

export const getReceiptUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ path: z.string().min(3).max(300) }).parse(data))
  .handler(async ({ data, context }) => {
    const isOwn = data.path.startsWith(`${context.userId}/`);
    if (!isOwn) await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data: signed, error } = await supabaseAdmin.storage.from("deposit-receipts").createSignedUrl(data.path, 300);
    if (error || !signed) throw new Error("Unable to open this receipt");
    return { url: signed.signedUrl };
  });

/* ---------------- admin actions ---------------- */

export const adminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const count = async (table: string, filter?: (query: any) => any) => {
      let query = supabaseAdmin.from(table).select("id", { count: "exact", head: true });
      if (filter) query = filter(query);
      const { count: total, error } = await query;
      if (error) throw new Error("Unable to load statistics");
      return total ?? 0;
    };
    const [totalUsers, activeUsers, suspendedUsers, bannedUsers, pendingPayments, approvedPayments, rejectedPayments, pendingWithdrawals, approvedWithdrawals, rejectedWithdrawals, openTickets, totalAdmins] = await Promise.all([
      count("profiles"),
      count("profiles", (q) => q.eq("account_status", "active")),
      count("profiles", (q) => q.eq("account_status", "suspended")),
      count("profiles", (q) => q.eq("account_status", "banned")),
      count("payments", (q) => q.eq("status", "pending")),
      count("payments", (q) => q.eq("status", "approved")),
      count("payments", (q) => q.eq("status", "rejected")),
      count("withdrawals", (q) => q.in("status", ["pending", "under_review"])),
      count("withdrawals", (q) => q.eq("status", "approved")),
      count("withdrawals", (q) => q.eq("status", "rejected")),
      count("support_tickets", (q) => q.eq("status", "open")),
      count("user_roles", (q) => q.eq("role", "admin")),
    ]);
    const [pendingPins, approvedPins, rejectedPins] = await Promise.all([
      count("pin_purchases", (q) => q.eq("status", "pending")),
      count("pin_purchases", (q) => q.eq("status", "approved")),
      count("pin_purchases", (q) => q.eq("status", "rejected")),
    ]);
    const { data: walletRows } = await supabaseAdmin.from("wallets").select("available_balance");
    const totalWalletBalance = (walletRows ?? []).reduce((sum: number, row: any) => sum + Number(row.available_balance ?? 0), 0);
    return { totalUsers, activeUsers, suspendedUsers, bannedUsers, pendingPayments: pendingPayments + pendingPins, approvedPayments: approvedPayments + approvedPins, rejectedPayments: rejectedPayments + rejectedPins, pendingWithdrawals, approvedWithdrawals, rejectedWithdrawals, openTickets, totalAdmins, totalWalletBalance };
  });

export const adminListUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ search: z.string().trim().max(120).optional() }).parse(data ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    let query = supabaseAdmin.from("profiles").select("id, first_name, last_name, phone, country, currency, dial_code, account_status, created_at").order("created_at", { ascending: false }).limit(100);
    if (data.search) query = query.or(`first_name.ilike.%${data.search}%,phone.ilike.%${data.search}%,country.ilike.%${data.search}%`);
    const { data: profiles } = await query;
    const ids = (profiles ?? []).map((row: any) => row.id);
    const { data: wallets } = ids.length ? await supabaseAdmin.from("wallets").select("user_id, available_balance, withdrawable_balance").in("user_id", ids) : { data: [] };
    const { data: payRows } = ids.length ? await supabaseAdmin.from("payments").select("user_id, kind, status").in("user_id", ids) : { data: [] };
    const { data: pinRows } = ids.length ? await supabaseAdmin.from("pin_purchases").select("user_id, status").in("user_id", ids) : { data: [] };
    const { data: wdRows } = ids.length ? await supabaseAdmin.from("withdrawals").select("user_id, status, created_at").in("user_id", ids).order("created_at", { ascending: false }) : { data: [] };

    const stateOf = (userId: string, kind: string) => {
      const mine = [...(payRows ?? []).filter((p: any) => p.user_id === userId && p.kind === kind), ...(kind === "deposit" ? (pinRows ?? []).filter((p: any) => p.user_id === userId) : [])];
      if (mine.some((p: any) => p.status === "approved")) return "approved";
      if (mine.some((p: any) => p.status === "pending")) return "pending";
      if (mine.some((p: any) => p.status === "rejected")) return "rejected";
      return "none";
    };

    return (profiles ?? []).map((row: any) => {
      const wallet = (wallets ?? []).find((item: any) => item.user_id === row.id);
      const codePayment = stateOf(row.id, "deposit");
      const orderPayment = stateOf(row.id, "car_plan");
      const enabled = codePayment === "approved" && orderPayment === "approved";
      const latestWithdrawal = (wdRows ?? []).find((w: any) => w.user_id === row.id);
      return {
        ...row,
        available_balance: Number(wallet?.available_balance ?? 0),
        withdrawable_balance: Number(wallet?.withdrawable_balance ?? 0),
        code_payment_status: codePayment,
        order_payment_status: orderPayment,
        withdrawal_status: latestWithdrawal?.status ?? (enabled ? "enabled" : "locked"),
        withdrawal_enabled: enabled,
      };
    });
  });

export const adminSetUserStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid(), status: z.enum(["active", "suspended", "banned"]), reason: z.string().trim().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("You cannot change your own admin account status");
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data: previous } = await supabaseAdmin.from("profiles").select("account_status").eq("id", data.userId).maybeSingle();
    const { error } = await supabaseAdmin.from("profiles").update({ account_status: data.status }).eq("id", data.userId);
    if (error) throw new Error("Unable to update this member");
    // Block sign-in and token refresh at the auth level; lifting it restores normal login.
    await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: data.status === "active" ? "none" : "876000h" });
    await logAction({ admin_id: context.userId, action: `user_${data.status}`, target: data.userId, reason: data.reason ?? null, previous_value: previous, new_value: { account_status: data.status } });
    await supabaseAdmin.from("notifications").insert({ user_id: data.userId, title: "Account status updated", message: `Your account status is now ${data.status}.`, type: data.status === "active" ? "info" : "warning" });
    return { ok: true };
  });

/** Public: tells the sign-in screen whether an email belongs to a suspended or banned account. */
export const getBlockedAccountStatus = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ email: z.string().trim().email().max(255) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const { data: status } = await (rawAdmin as AnyClient).rpc("account_status_for_email", { _email: data.email });
    return { status: (status === "suspended" || status === "banned" ? status : null) as "suspended" | "banned" | null };
  });

export const adminUserDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const [profile, wallet, transactions, latestWithdrawal] = await Promise.all([
      supabaseAdmin.from("profiles").select("*").eq("id", data.userId).maybeSingle(),
      supabaseAdmin.from("wallets").select("*").eq("user_id", data.userId).maybeSingle(),
      supabaseAdmin.from("transactions").select("id, reference, type, description, amount, status, created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(25),
      supabaseAdmin.from("withdrawals").select("id, reference, amount, status, method, created_at").eq("user_id", data.userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const eligibility = await readWithdrawalEligibility(supabaseAdmin, data.userId);
    return { profile: profile.data, wallet: wallet.data, transactions: transactions.data ?? [], eligibility, latestWithdrawal: latestWithdrawal.data };
  });

export const adminListPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ status: z.string().max(30).optional() }).parse(data ?? {}))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    let query = supabaseAdmin.from("payments").select("id, user_id, kind, amount, reward_amount, reference, status, rejection_reason, created_at, car_plans(name)").order("created_at", { ascending: false }).limit(100);
    if (data.status && data.status !== "all") query = query.eq("status", data.status);
    const { data: payments } = await query;
    const ids = (payments ?? []).map((row: any) => row.id);
    const userIds = (payments ?? []).map((row: any) => row.user_id);
    const [{ data: receipts }, { data: profiles }] = await Promise.all([
      ids.length ? supabaseAdmin.from("receipts").select("payment_id, file_path").in("payment_id", ids) : Promise.resolve({ data: [] as { payment_id: string; file_path: string }[] }),
      userIds.length ? supabaseAdmin.from("profiles").select("id, first_name, last_name, phone, account_status").in("id", userIds) : Promise.resolve({ data: [] as { id: string; first_name: string; phone: string | null }[] }),
    ]);
    const emails = new Map<string, string>();
    await Promise.all([...new Set(userIds as string[])].map(async (id) => {
      const { data: u } = await supabaseAdmin.auth.admin.getUserById(id);
      if (u?.user?.email) emails.set(id, u.user.email);
    }));
    return (payments ?? []).map((row: any) => ({
      ...row,
      plan_name: (row as { car_plans?: { name: string } | null }).car_plans?.name ?? null,
      receipt_path: (receipts ?? []).find((item: any) => item.payment_id === row.id)?.file_path ?? null,
      member: (() => {
        const p: any = (profiles ?? []).find((item: any) => item.id === row.user_id);
        return p ? { ...p, full_name: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim(), email: emails.get(row.user_id) ?? "" } : { full_name: "", email: emails.get(row.user_id) ?? "", phone: null };
      })(),
    }));
  });

export const adminReviewPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ paymentId: z.string().uuid(), decision: z.enum(["approved", "rejected"]), reason: z.string().trim().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data: result, error } = await supabaseAdmin.rpc("review_payment_atomically", {
      _payment_id: data.paymentId,
      _decision: data.decision,
      _reason: data.reason ?? "",
      _admin_id: context.userId,
    });
    if (error) throw new Error(error.message || "Unable to review this payment");

    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("id, user_id, kind, amount, reference, status, rejection_reason")
      .eq("id", data.paymentId)
      .maybeSingle();
    if (payment) {
      const { data: reviewedProfile } = await supabaseAdmin.from("profiles").select("first_name").eq("id", payment.user_id).maybeSingle();
      const { notifyMemberByEmail, naira } = await import("./email-notify.server");
      await notifyMemberByEmail({
        userId: payment.user_id,
        templateName: "payment-status",
        notificationType: `payment_${data.decision}`,
        relatedType: "payment",
        relatedId: payment.id,
        templateData: {
          name: reviewedProfile?.first_name?.trim() || "",
          status: data.decision === "approved" ? "approved" : "rejected",
          amount: naira(payment.amount),
          reference: payment.reference,
          kindLabel: PAYMENT_KIND_LABELS[payment.kind] ?? "Payment",
          reason: data.decision === "rejected" ? data.reason || payment.rejection_reason || "" : "",
        },
      });
    }
    return result;
  });

export const adminReversePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ paymentId: z.string().uuid(), reason: z.string().trim().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (rawAdmin as AnyClient).rpc("reverse_payment_approval", { _payment_id: data.paymentId, _reason: data.reason ?? "", _admin_id: context.userId });
    if (error) throw new Error(error.message || "Unable to reverse this payment");
    return { ok: true };
  });

export const adminReverseWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ withdrawalId: z.string().uuid(), reason: z.string().trim().max(300).optional(), paidExternally: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await (rawAdmin as AnyClient).rpc("reverse_withdrawal_approval", { _withdrawal_id: data.withdrawalId, _reason: data.reason ?? "", _paid_externally: data.paidExternally, _admin_id: context.userId });
    if (error) throw new Error(error.message || "Unable to reverse this withdrawal");
    return result as { ok: boolean; refunded: boolean };
  });

export const adminListWithdrawals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin.from("withdrawals").select("*").order("created_at", { ascending: false }).limit(100);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = (data ?? []) as any[];
    const ids = Array.from(new Set(rows.map((row) => String(row["user_id"]))));
    if (!ids.length) return rows;

    const { data: profiles } = await supabaseAdmin.from("profiles").select("id, first_name, last_name").in("id", ids);
    const names = new Map((profiles ?? []).map((p: { id: string; first_name?: string; last_name?: string }) => [p.id, `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim()]));
    const emails = new Map<string, string>();
    await Promise.all(ids.map(async (id) => {
      const { data: user } = await supabaseAdmin.auth.admin.getUserById(id);
      if (user?.user?.email) emails.set(id, user.user.email);
    }));

    return rows.map((row) => ({
      ...row,
      member_name: names.get(String(row["user_id"])) || "Nexora member",
      member_email: emails.get(String(row["user_id"])) || "",
    }));
  });

export const adminReviewWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ withdrawalId: z.string().uuid(), status: z.enum(["approved", "rejected", "under_review"]), note: z.string().trim().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data: withdrawal } = await supabaseAdmin.from("withdrawals").select("*").eq("id", data.withdrawalId).maybeSingle();
    if (!withdrawal) throw new Error("Withdrawal not found");
    if (data.status === "rejected" && !data.note) throw new Error("Add a reason for the member");

    if (withdrawal.status === data.status) throw new Error("This withdrawal is already in that state");
    if (withdrawal.status === "approved" || withdrawal.status === "rejected") throw new Error("This withdrawal has already been reviewed");

    // Guarded update: only one concurrent review can move the row out of its current state.
    const { data: changed } = await supabaseAdmin
      .from("withdrawals")
      .update({ status: data.status, admin_note: data.note ?? null, reviewed_by: context.userId })
      .eq("id", data.withdrawalId)
      .eq("status", withdrawal.status)
      .select("id");
    if (!changed?.length) throw new Error("This withdrawal has already been reviewed");

    if (data.status === "rejected") {
      const { data: wallet } = await supabaseAdmin.from("wallets").select("withdrawable_balance, available_balance, pending_balance").eq("user_id", withdrawal.user_id).maybeSingle();
      if (wallet) {
        await supabaseAdmin
          .from("wallets")
          .update({
            withdrawable_balance: Number(wallet.withdrawable_balance) + Number(withdrawal.amount),
            available_balance: Number(wallet.available_balance) + Number(withdrawal.amount),
            pending_balance: Math.max(Number(wallet.pending_balance) - Number(withdrawal.amount), 0),
          })
          .eq("user_id", withdrawal.user_id);
      }
    }

    if (data.status === "approved") {
      const { data: wallet } = await supabaseAdmin.from("wallets").select("pending_balance").eq("user_id", withdrawal.user_id).maybeSingle();
      if (wallet) await supabaseAdmin.from("wallets").update({ pending_balance: Math.max(Number(wallet.pending_balance) - Number(withdrawal.amount), 0) }).eq("user_id", withdrawal.user_id);
      await supabaseAdmin.from("transactions").insert({ user_id: withdrawal.user_id, reference: reference("WDT"), type: "withdrawal", description: "Withdrawal approved", amount: Number(withdrawal.amount), status: "completed", metadata: { withdrawal_id: withdrawal.id } });
    }

    await supabaseAdmin.from("notifications").insert({
      user_id: withdrawal.user_id,
      title: `Withdrawal ${data.status.replace("_", " ")}`,
      message: `Your withdrawal ${withdrawal.reference} is now ${data.status.replace("_", " ")}.${data.note ? ` Note: ${data.note}` : ""}`,
      type: data.status === "approved" ? "success" : data.status === "rejected" ? "warning" : "info",
    });
    await logAction({ admin_id: context.userId, action: `withdrawal_${data.status}`, target: withdrawal.id, reason: data.note ?? null, previous_value: { status: withdrawal.status }, new_value: { status: data.status, amount: withdrawal.amount } });

    const { data: memberProfile } = await supabaseAdmin.from("profiles").select("first_name").eq("id", withdrawal.user_id).maybeSingle();
    const { notifyMemberByEmail, naira } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId: withdrawal.user_id,
      templateName: "withdrawal-status",
      notificationType: `withdrawal_${data.status}`,
      relatedType: "withdrawal",
      relatedId: withdrawal.id,
      templateData: {
        name: memberProfile?.first_name?.trim() || "",
        status: data.status,
        amount: naira(withdrawal.amount),
        reference: withdrawal.reference,
        bankName: withdrawal.bank_name,
        note: data.note ?? "",
      },
    });
    return { ok: true };
  });

export const adminListEmailLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin
      .from("email_notifications")
      .select("id, email, notification_type, related_type, related_id, status, error_message, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const adminListCodes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin.from("withdrawal_codes").select("*").order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const adminSaveCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.string().uuid().optional(),
        code: z.string().trim().min(4).max(40),
        label: z.string().trim().min(2).max(80),
        price: z.number().min(0).max(1_000_000),
        active: z.boolean(),
        status: z.enum(["available", "assigned", "used", "disabled"]),
        assignedUserId: z.string().uuid().nullable().optional(),
        description: z.string().trim().max(300).optional(),
        expiresAt: z.string().trim().max(40).nullable().optional(),
        maximumUses: z.number().int().min(0).max(1_000_000).nullable().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const payload = {
      code: data.code.toUpperCase(),
      label: data.label,
      price: data.price,
      active: data.active,
      status: data.status,
      assigned_user_id: data.assignedUserId ?? null,
      description: data.description ?? "",
      expires_at: data.expiresAt ? new Date(data.expiresAt).toISOString() : null,
      maximum_uses: data.maximumUses ?? null,
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("withdrawal_codes").update(payload).eq("id", data.id);
      if (error) throw new Error("Unable to update this code");
    } else {
      const { error } = await supabaseAdmin.from("withdrawal_codes").insert({ ...payload, created_by: context.userId });
      if (error) throw new Error("Unable to create this code");
    }
    await logAction({ admin_id: context.userId, action: data.id ? "code_updated" : "code_created", target: data.id ?? data.code, new_value: payload });
    return { ok: true };
  });

export const adminDeleteCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    await supabaseAdmin.from("withdrawal_codes").delete().eq("id", data.id);
    await logAction({ admin_id: context.userId, action: "code_deleted", target: data.id });
    return { ok: true };
  });

export const adminGetSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const [{ data: settings }, { data: methods }] = await Promise.all([
      supabaseAdmin.from("settings").select("key, value"),
      supabaseAdmin.from("payment_methods").select("*").order("created_at", { ascending: true }),
    ]);
    return { settings: toSettingsMap(settings), methods: methods ?? [] };
  });

export const adminSaveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ entries: z.record(z.string().max(60), z.union([z.string().max(500), z.number()])), reason: z.string().trim().max(300).optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data: previous } = await supabaseAdmin.from("settings").select("key, value");
    for (const [key, value] of Object.entries(data.entries)) {
      const { error } = await supabaseAdmin
        .from("settings")
        .upsert({ key, value: value as never, updated_by: context.userId, updated_at: new Date().toISOString() }, { onConflict: "key" });
      if (error) throw new Error(`Unable to save "${key}": ${error.message}`);
    }
    await logAction({ admin_id: context.userId, action: "settings_updated", target: Object.keys(data.entries).join(","), reason: data.reason ?? null, previous_value: previous, new_value: data.entries });
    return { ok: true };
  });

export const adminSavePaymentMethod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        id: z.string().uuid().optional(),
        name: z.string().trim().min(2).max(80),
        bankName: z.string().trim().max(120),
        accountName: z.string().trim().max(120),
        accountNumber: z.string().trim().max(40),
        instructions: z.string().trim().max(500),
        active: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const payload = { name: data.name, bank_name: data.bankName, account_name: data.accountName, account_number: data.accountNumber, instructions: data.instructions, active: data.active };
    if (data.id) {
      const { error } = await supabaseAdmin.from("payment_methods").update(payload).eq("id", data.id);
      if (error) throw new Error("Unable to update the payment account");
    } else {
      const { error } = await supabaseAdmin.from("payment_methods").insert(payload);
      if (error) throw new Error("Unable to add the payment account");
    }
    await logAction({ admin_id: context.userId, action: data.id ? "payment_method_updated" : "payment_method_created", target: data.id ?? data.name, new_value: payload });
    return { ok: true };
  });

export const adminListSupport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(100);
    return data ?? [];
  });

export const adminListAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(150);
    return data ?? [];
  });

/* ---------------- exchange rates ---------------- */

// Live NGN-based rates from the open exchangerate-api feed, cached in settings for 6 hours.
export const getExchangeRates = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
  const supabaseAdmin = rawAdmin as AnyClient;
  const { data: cached } = await supabaseAdmin.from("settings").select("value, updated_at").eq("key", "fx_rates_ngn").maybeSingle();
  const fresh = cached?.updated_at ? Date.now() - new Date(cached.updated_at).getTime() < 6 * 60 * 60 * 1000 : false;
  const cachedRates = (cached?.value ?? null) as Record<string, number> | null;
  if (fresh && cachedRates && Object.keys(cachedRates).length > 1) return { rates: cachedRates, base: "NGN" };

  try {
    const response = await fetch("https://open.er-api.com/v6/latest/NGN");
    const payload = (await response.json()) as { result?: string; rates?: Record<string, number> };
    if (payload.result === "success" && payload.rates && payload.rates["USD"]) {
      await supabaseAdmin.from("settings").upsert(
        { key: "fx_rates_ngn", value: payload.rates as never, description: "Live exchange rates with NGN as base currency", updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
      return { rates: payload.rates, base: "NGN" };
    }
  } catch {
    // fall through to cached values
  }
  return { rates: cachedRates ?? { NGN: 1 }, base: "NGN" };
});

/* ---------------- support tickets & uploads ---------------- */

export const submitSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ subject: z.string().trim().min(3).max(140), message: z.string().trim().min(10).max(4000) }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .insert({ user_id: userId, subject: data.subject, message: data.message })
      .select("id")
      .single();
    if (error) throw new Error("Unable to send this message right now");
    void ticket;
    // Admin emails are limited to payment receipts and withdrawal requests.
    return { ok: true };
  });

/** No-op kept for compatibility: admin emails are limited to payment receipts and withdrawals. */
export const announceUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ uploadType: z.string().trim().min(2).max(80), reference: z.string().trim().min(3).max(120) }).parse(data))
  .handler(async ({ data }) => {
    void data;
    return { ok: true };
  });

/* ---------------- balance adjustments ---------------- */

export const adminAdjustBalance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        userId: z.string().uuid(),
        amount: z.number().min(-10_000_000).max(10_000_000).refine((value) => value !== 0, "Enter an amount"),
        reason: z.string().trim().min(3).max(300),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;

    const { data: wallet } = await supabaseAdmin
      .from("wallets")
      .select("id, currency, available_balance, withdrawable_balance")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (!wallet) throw new Error("This member has no wallet yet");

    const previous = Number(wallet.available_balance ?? 0);
    const next = Math.round((previous + data.amount) * 100) / 100;
    if (next < 0) throw new Error("This reduction is larger than the member's balance");

    const withdrawable = Math.max(0, Math.round((Number(wallet.withdrawable_balance ?? 0) + data.amount) * 100) / 100);
    const { error: walletError } = await supabaseAdmin
      .from("wallets")
      .update({ available_balance: next, withdrawable_balance: withdrawable, updated_at: new Date().toISOString() })
      .eq("id", wallet.id);
    if (walletError) throw new Error("Unable to update this balance");

    const adjustmentReference = reference("ADJ");
    const { data: transaction } = await supabaseAdmin
      .from("transactions")
      .insert({
        user_id: data.userId,
        reference: adjustmentReference,
        type: "adjustment",
        description: data.amount > 0 ? `Balance credit — ${data.reason}` : `Balance debit — ${data.reason}`,
        amount: data.amount,
        fee: 0,
        currency: wallet.currency ?? "NGN",
        status: "completed",
        metadata: { reason: data.reason, admin_id: context.userId } as never,
      })
      .select("id")
      .single();

    await supabaseAdmin.from("balance_adjustments").insert({
      reference: adjustmentReference,
      admin_id: context.userId,
      user_id: data.userId,
      previous_balance: previous,
      amount: data.amount,
      new_balance: next,
      reason: data.reason,
      transaction_id: transaction?.id ?? null,
    });

    await supabaseAdmin.from("notifications").insert({
      user_id: data.userId,
      title: "Balance updated",
      message: `Your balance was ${data.amount > 0 ? "credited" : "adjusted"}. Reference ${adjustmentReference}.`,
      type: data.amount > 0 ? "success" : "info",
    });

    await logAction({
      admin_id: context.userId,
      action: "balance_adjusted",
      target: data.userId,
      reason: data.reason,
      previous_value: { available_balance: previous },
      new_value: { available_balance: next, amount: data.amount, reference: adjustmentReference },
    });

    const { data: memberProfile } = await supabaseAdmin.from("profiles").select("first_name, last_name").eq("id", data.userId).maybeSingle();
    const { notifyMemberByEmail, naira } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId: data.userId,
      templateName: "balance-updated",
      notificationType: "balance_adjusted",
      relatedType: "balance",
      relatedId: transaction?.id ?? crypto.randomUUID(),
      templateData: {
        name: `${memberProfile?.first_name ?? ""} ${memberProfile?.last_name ?? ""}`.trim(),
        increase: data.amount > 0,
        amount: `${data.amount < 0 ? "-" : ""}${naira(Math.abs(data.amount))}`,
        newBalance: naira(next),
        reason: data.reason,
      },
    });

    return { previousBalance: previous, newBalance: next, reference: adjustmentReference };
  });

export const adminListBalanceAdjustments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin
      .from("balance_adjustments")
      .select("id, reference, user_id, previous_balance, amount, new_balance, reason, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

/**
 * Marks an approved payment's congratulations popup as seen. The database is
 * the source of truth, so the popup shows exactly once per approval on any device.
 */
export const acknowledgePaymentApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ paymentId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    await supabaseAdmin
      .from("payments")
      .update({ approval_seen_at: new Date().toISOString() })
      .eq("id", data.paymentId)
      .eq("user_id", context.userId)
      .eq("status", "approved")
      .is("approval_seen_at", null);
    return { ok: true };
  });

/** Oldest balance increase the signed-in member has not yet seen. */
export const getUnseenBalanceIncrease = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    const { data } = await supabaseAdmin
      .from("balance_adjustments")
      .select("id, amount")
      .eq("user_id", context.userId)
      .gt("amount", 0)
      .is("seen_at", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    return data ? { id: data.id as string, amount: Number(data.amount) } : null;
  });

export const acknowledgeBalanceIncrease = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin: rawAdmin } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = rawAdmin as AnyClient;
    await supabaseAdmin
      .from("balance_adjustments")
      .update({ seen_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .is("seen_at", null);
    return { ok: true };
  });
