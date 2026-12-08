type PromotionPlan = { id: string; name: string; category: string; price: number };

const tierNames = ["Basic Promotion", "Premium Promotion", "Pro Promotion", "VIP Promotion"];

// Display labels only: the original plan identifiers and financial values stay intact.
export function promotionLayout<T extends PromotionPlan>(plans: T[]) {
  const promotions = plans.filter((plan) => plan.category === "promotion").sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  const labels = new Map(promotions.map((plan, index) => [plan.id, tierNames[index] ?? plan.name]));
  return {
    label: (plan: T) => labels.get(plan.id) ?? plan.name,
    arrange: (visible: T[]) => [...visible].sort((a, b) => a.price - b.price || a.id.localeCompare(b.id)),
  };
}