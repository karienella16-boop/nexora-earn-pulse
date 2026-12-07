import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/withdraw")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Withdraw funds — Nexora Earnings" }, { name: "description", content: "Review your eligibility and request a Nexora Earnings withdrawal." }, { property: "og:title", content: "Withdraw funds — Nexora Earnings" }, { property: "og:description", content: "Review your eligibility and request a Nexora Earnings withdrawal." }] }),
  component: () => <NexoraApp page="withdraw" />,
});