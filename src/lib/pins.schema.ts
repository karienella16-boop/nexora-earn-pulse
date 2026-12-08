import { z } from "zod";

export const pinPurchaseInput = z.object({
  id: z.string().uuid(),
  paymentMethodId: z.string().uuid(),
  receiptPath: z.string().min(3).max(300),
  expectedPrice: z.number().positive().max(10_000_000),
});
export const pinReviewInput = z.object({
  id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().trim().max(300).default(""),
});
export const pinPackageInput = z.object({
  name: z.string().trim().min(2).max(80),
  price: z.number().positive().max(10_000_000),
  instructions: z.string().trim().min(3).max(1500),
  active: z.boolean(),
});

export function codeOrderEligibility(payments: { kind: string; status: string }[], pinPurchases: { status: string }[]) {
  const has = (kind: string, status: string) => payments.some((row) => row.kind === kind && row.status === status);
  const codePaymentApproved = has("deposit", "approved") || pinPurchases.some((row) => row.status === "approved");
  const orderPaymentApproved = has("car_plan", "approved");
  return {
    codePaymentApproved,
    codePaymentPending: has("deposit", "pending") || pinPurchases.some((row) => row.status === "pending"),
    orderPaymentApproved,
    orderPaymentPending: has("car_plan", "pending"),
    withdrawalEnabled: codePaymentApproved && orderPaymentApproved,
  };
}