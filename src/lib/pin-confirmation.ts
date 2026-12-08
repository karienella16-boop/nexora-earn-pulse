type Purchase = { id: string; status: string; reviewed_at: string | null };
type Pin = { purchase_id: string | null; code: string; status: string };

export function confirmedPurchasePin<T extends Pin>(purchase: Purchase | undefined, pins: T[]): T | null {
  if (!purchase || purchase.status !== "approved" || !purchase.reviewed_at) return null;
  return pins.find((pin) => pin.purchase_id === purchase.id && pin.code.trim().length > 0) ?? null;
}