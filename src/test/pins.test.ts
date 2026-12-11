import { describe, expect, it } from "vitest";
import { codeOrderEligibility, pinPackageInput, pinPurchaseInput, pinReviewInput } from "@/lib/pins.schema";

describe("PIN purchases", () => {
  it("keeps withdrawal locked with an approved PIN but no promotion order", () => {
    expect(codeOrderEligibility([], [{ status: "approved" }])).toMatchObject({ codePaymentApproved: true, withdrawalEnabled: false });
  });
  it("unlocks withdrawal when the PIN and promotion order are both approved", () => {
    expect(codeOrderEligibility([{ kind: "car_plan", status: "approved" }], [{ status: "approved" }]).withdrawalEnabled).toBe(true);
  });
  it("keeps withdrawal locked while the promotion order is pending or rejected", () => {
    for (const status of ["pending", "rejected"]) expect(codeOrderEligibility([{ kind: "car_plan", status }], [{ status: "approved" }]).withdrawalEnabled).toBe(false);
  });
  it("does not count another PIN or withdrawal fee as a promotion order", () => {
    expect(codeOrderEligibility([{ kind: "deposit", status: "approved" }, { kind: "withdrawal_fee", status: "approved" }], [{ status: "approved" }]).withdrawalEnabled).toBe(false);
  });
  it("keeps withdrawal locked for pending or rejected PIN payments", () => {
    for (const status of ["pending", "rejected"]) expect(codeOrderEligibility([{ kind: "car_plan", status: "approved" }], [{ status }]).withdrawalEnabled).toBe(false);
  });
  it("requires a stable unique purchase identifier for retries", () => {
    const input = { id: "75f8ac2c-7736-4f78-8004-1ed76265068c", paymentMethodId: "6ef5a415-d120-49b4-af9b-efc7ac083ed5", receiptPath: "member/receipt.png", expectedPrice: 6200 };
    expect(pinPurchaseInput.parse(input).id).toBe(input.id);
    expect(pinPurchaseInput.safeParse({ ...input, id: "" }).success).toBe(false);
  });
  it("requires a receipt before requesting payment confirmation", () => {
    expect(pinPurchaseInput.safeParse({ id: "75f8ac2c-7736-4f78-8004-1ed76265068c", paymentMethodId: "6ef5a415-d120-49b4-af9b-efc7ac083ed5", receiptPath: "", expectedPrice: 6200 }).success).toBe(false);
  });
  it("allows only approval or rejection decisions", () => {
    expect(pinReviewInput.parse({ id: "75f8ac2c-7736-4f78-8004-1ed76265068c", decision: "approved" }).decision).toBe("approved");
    expect(pinReviewInput.safeParse({ id: "75f8ac2c-7736-4f78-8004-1ed76265068c", decision: "issued" }).success).toBe(false);
  });
  it("requires a positive admin-controlled fixed package price", () => {
    const pkg = { name: "Nexora PIN", price: 6200, instructions: "Confirm payment before issuing a PIN.", active: true };
    expect(pinPackageInput.parse(pkg).price).toBe(6200);
    expect(pinPackageInput.safeParse({ ...pkg, price: 0 }).success).toBe(false);
  });
});