import { describe, expect, it } from "vitest";
import { confirmedPurchasePin } from "../lib/pin-confirmation";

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