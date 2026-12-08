import { describe, expect, it } from "vitest";
import { confirmedPurchasePin, currentPinPurchase } from "../lib/pin-confirmation";

describe("verified PIN confirmation", () => {
  const pin = { purchase_id: "purchase-1", code: "NX-UNIQUE-TEST", status: "active" };
  it("never confirms a pending payment even if a PIN is present", () => {
    expect(confirmedPurchasePin({ id: "purchase-1", status: "pending", reviewed_at: null }, [pin])).toBeNull();
  });
  it("never confirms a rejected payment", () => {
    expect(confirmedPurchasePin({ id: "purchase-1", status: "rejected", reviewed_at: "2026-12-08T11:44:00Z" }, [pin])).toBeNull();
  });
  it("requires the verified purchase's own issued PIN", () => {
    expect(confirmedPurchasePin({ id: "other-purchase", status: "approved", reviewed_at: "2026-12-08T11:44:00Z" }, [pin])).toBeNull();
  });
  it("returns only the real approved purchase PIN", () => {
    expect(confirmedPurchasePin({ id: "purchase-1", status: "approved", reviewed_at: "2026-12-08T11:44:00Z" }, [pin])).toBe(pin);
  });
});

describe("Buy PIN account workflow", () => {
  const approved = { id: "a", status: "approved", reviewed_at: "2026-12-08T13:00:00Z" };
  const pending = { id: "p", status: "pending", reviewed_at: null };
  const rejected = { id: "r", status: "rejected", reviewed_at: "2026-12-08T12:00:00Z" };
  it("always reuses the approved payment", () => { expect(currentPinPurchase([rejected, pending, approved], "r", true)).toBe(approved); });
  it("reuses pending without a purchase URL", () => { expect(currentPinPurchase([rejected, pending])).toBe(pending); });
  it("shows rejected status on return", () => { expect(currentPinPurchase([rejected])).toBe(rejected); });
  it("allows a new form after rejection", () => { expect(currentPinPurchase([rejected], undefined, true)).toBeUndefined(); });
});
