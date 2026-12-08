type Purchase = { id: string; status: string; reviewed_at: string | null };
type Pin = { purchase_id: string | null; code: string; status: string };

export function confirmedPurchasePin<T extends Pin>(purchase: Purchase | undefined, pins: T[]): T | null {
  if (!purchase || purchase.status !== "approved" || !purchase.reviewed_at) return null;
  return pins.find((pin) => pin.purchase_id === purchase.id && pin.code.trim().length > 0) ?? null;
}

/** Approved and pending records always take priority over a requested history row. */
export function currentPinPurchase<T extends Purchase>(purchases: T[], selectedId?: string, retryRejected = false): T | undefined {
  return purchases.find((p) => p.status === "approved")
    ?? purchases.find((p) => p.status === "pending")
    ?? (retryRejected ? undefined : purchases.find((p) => p.id === selectedId) ?? purchases[0]);
}
