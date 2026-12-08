type PromotionPlan = { id: string; name: string; category: string; price: number };

const tierNames = ["Basic Promotion", "Premium Promotion", "Pro Promotion", "VIP Promotion"];

// Display labels only: the original plan identifiers and financial values stay intact.
export function promotionLayout<T extends PromotionPlan>(plans: T[]) {
  const promotions = plans.filter((plan) => plan.category === "promotion").sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  const labels = new Map(promotions.map((plan, index) => [plan.id, tierNames[index] ?? plan.name]));
  const ranks = new Map(promotions.map((plan, index) => [plan.id, index]));
  return {
    label: (plan: T) => labels.get(plan.id) ?? plan.name,
    arrange: (visible: T[]) => [
      ...visible.filter((plan) => plan.category === "promotion").sort((a, b) => (ranks.get(a.id) ?? 0) - (ranks.get(b.id) ?? 0)),
      ...visible.filter((plan) => plan.category !== "promotion"),
    ],
  };
}