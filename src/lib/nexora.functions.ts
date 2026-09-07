import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const rewardInput = z.object({ idempotencyKey: z.string().uuid() });
const withdrawalInput = z.object({
  amount: z.number().positive().max(10_000_000),
  bankName: z.string().trim().min(2).max(120),
  accountName: z.string().trim().min(2).max(120),
  accountNumber: z.string().trim().regex(/^\d{6,20}$/),
});
const depositInput = z.object({
  amount: z.number().positive().max(10_000_000),
  paymentMethodId: z.string().uuid(),
  receiptPath: z.string().trim().max(300),
});

export const spinReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => rewardInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase
      .from("reward_spins")
      .select("id, reward_amount, status")
      .eq("user_id", userId)
      .eq("idempotency_key", data.idempotencyKey)
      .maybeSingle();
    if (existing) return existing;

    const rewards = [250, 5000, 10000, 15000, 20000, 40000, 80000, 120000, 250000];
    const amount = rewards[Math.floor(Math.random() * rewards.length)] ?? 250;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const reference = `REWARD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const { data: spin, error } = await supabaseAdmin
      .from("reward_spins")
      .insert({ user_id: userId, idempotency_key: data.idempotencyKey, reward_amount: amount, status: "credited", accepted_at: new Date().toISOString() })
      .select("id, reward_amount, status")
      .single();
    if (error || !spin) throw new Error("Unable to create reward spin");
    const { data: transaction, error: transactionError } = await supabaseAdmin
      .from("transactions")
      .insert({ user_id: userId, reference, type: "promotional_reward", description: "Promotional reward", amount, status: "completed", metadata: { promotional: true, spin_id: spin.id } })
      .select("id")
      .single();
    if (transactionError || !transaction) throw new Error("Unable to credit reward");
    await supabaseAdmin.from("reward_transactions").insert({ user_id: userId, reward_spin_id: spin.id, transaction_id: transaction.id, amount });
    const { data: wallet } = await supabaseAdmin.from("wallets").select("available_balance, promotional_balance").eq("user_id", userId).single();
    if (wallet) await supabaseAdmin.from("wallets").update({ available_balance: Number(wallet.available_balance) + amount, promotional_balance: Number(wallet.promotional_balance) + amount }).eq("user_id", userId);
    await supabaseAdmin.from("reward_spins").update({ credited_transaction_id: transaction.id }).eq("id", spin.id);
    return spin;
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => withdrawalInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: wallet }, { data: setting }] = await Promise.all([
      supabase.from("wallets").select("withdrawable_balance").eq("user_id", userId).single(),
      supabase.from("settings").select("value").eq("key", "withdrawal_threshold").single(),
    ]);
    const threshold = Number(setting?.value ?? 20000);
    const eligible = Number(wallet?.withdrawable_balance ?? 0);
    if (eligible < threshold || data.amount > eligible) throw new Error("Your eligible balance does not meet this withdrawal request");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: withdrawal, error } = await supabaseAdmin.from("withdrawals").insert({ user_id: userId, reference: `WD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, amount: data.amount, fee: 0, net_amount: data.amount, bank_name: data.bankName, account_name: data.accountName, account_number_last4: data.accountNumber.slice(-4), status: "pending" }).select("id, reference").single();
    if (error || !withdrawal) throw new Error("Unable to create withdrawal request");
    await supabaseAdmin.from("wallets").update({ withdrawable_balance: eligible - data.amount }).eq("user_id", userId);
    return withdrawal;
  });

export const submitDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => depositInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.receiptPath.startsWith(`${userId}/`)) throw new Error("Invalid receipt path");
    const { data: method } = await supabase.from("payment_methods").select("id, fee, minimum_deposit, maximum_deposit").eq("id", data.paymentMethodId).eq("active", true).single();
    if (!method || data.amount < method.minimum_deposit || data.amount > method.maximum_deposit) throw new Error("This deposit amount is outside the configured limits");
    const { data: deposit, error } = await supabase.from("deposits").insert({ user_id: userId, payment_method_id: method.id, amount: data.amount, fee: method.fee, total: data.amount + method.fee, payment_reference: `NEX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, payment_date: new Date().toISOString().slice(0, 10), receipt_path: data.receiptPath, status: "pending" }).select("id").single();
    if (error || !deposit) throw new Error("Unable to submit deposit");
    return deposit;
  });