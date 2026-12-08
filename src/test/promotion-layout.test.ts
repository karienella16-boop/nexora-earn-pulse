import { describe, expect, it } from "vitest";
import { promotionLayout } from "../lib/promotion-layout";

describe("promotion presentation order", () => {
  const plans = [
    { id: "vip", name: "Lucid Air", category: "promotion", price: 165000, reward_amount: 230000 },
    { id: "premium", name: "Existing model", category: "promotion", price: 120000, reward_amount: 168000 },
    { id: "basic", name: "Buick", category: "promotion", price: 100000, reward_amount: 147000 },
    { id: "pro", name: "Tesla Cybertruck", category: "promotion", price: 150000, reward_amount: 215000 },
  ];
  it("keeps Basic, Premium, Pro, VIP in order even when the visible list is reversed", () => {
    const layout = promotionLayout(plans);
    expect(layout.arrange([...plans].reverse()).map(layout.label)).toEqual([
      "Basic Promotion", "Premium Promotion", "Pro Promotion", "VIP Promotion",
    ]);
  });
  it("retains the exact original plan records, prices and rewards", () => {
    const result = promotionLayout(plans).arrange(plans);
    for (const plan of result) expect(plan).toBe(plans.find((original) => original.id === plan.id));
    expect(result.map((plan) => [plan.price, plan.reward_amount])).toEqual([
      [100000, 147000], [120000, 168000], [150000, 215000], [165000, 230000],
    ]);
  });
  it("places the 15000 car package before promotions and sorts every category by price", () => {
    const all = [...plans, { id: "entry", name: "Cadillac", category: "car", price: 15000, reward_amount: 22000 }, { id: "top", name: "Lincoln", category: "car", price: 200000, reward_amount: 300000 }];
    const result = promotionLayout(all).arrange(all);
    expect(result.map((plan) => plan.price)).toEqual([15000, 100000, 120000, 150000, 165000, 200000]);
    expect(result).toHaveLength(all.length);
  });
  it("automatically places a newly added package between its price neighbours without mutating input", () => {
    const all = [...plans, { id: "new", name: "GMC", category: "promotion", price: 110000, reward_amount: 160000 }];
    const original = [...all];
    expect(promotionLayout(all).arrange(all).map((plan) => plan.price)).toEqual([100000, 110000, 120000, 150000, 165000]);
    expect(all).toEqual(original);
  });
});