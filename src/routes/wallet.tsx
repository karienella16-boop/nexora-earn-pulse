import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/wallet")({
  head: () => ({ meta: [{ title: "Wallet — Nexora Earnings" }, { name: "description", content: "Review your Nexora Earnings balances and wallet history." }, { property: "og:title", content: "Wallet — Nexora Earnings" }, { property: "og:description", content: "Review your Nexora Earnings balances and wallet history." }] }),
  component: () => <NexoraApp page="wallet" />,
});