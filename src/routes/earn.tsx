import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/earn")({
  head: () => ({ meta: [{ title: "Earn rewards — Nexora Earnings" }, { name: "description", content: "Explore eligible promotional rewards in your Nexora wallet." }, { property: "og:title", content: "Earn rewards — Nexora Earnings" }, { property: "og:description", content: "Explore eligible promotional rewards in your Nexora wallet." }] }),
  component: () => <NexoraApp page="earn" />,
});