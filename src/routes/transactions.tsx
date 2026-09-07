import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/transactions")({
  head: () => ({ meta: [{ title: "Activity — Nexora Earnings" }, { name: "description", content: "Review the financial activity recorded in your Nexora wallet." }, { property: "og:title", content: "Activity — Nexora Earnings" }, { property: "og:description", content: "Review the financial activity recorded in your Nexora wallet." }] }),
  component: () => <NexoraApp page="transactions" />,
});