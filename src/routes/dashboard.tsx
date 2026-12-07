import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Dashboard — Nexora Earnings" }, { name: "description", content: "See your Nexora Earnings balance, activity, and eligible rewards." }, { property: "og:title", content: "Dashboard — Nexora Earnings" }, { property: "og:description", content: "See your Nexora Earnings balance, activity, and eligible rewards." }] }),
  component: () => <NexoraApp page="dashboard" />,
});