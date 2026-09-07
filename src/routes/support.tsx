import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/support")({
  head: () => ({ meta: [{ title: "Support — Nexora Earnings" }, { name: "description", content: "Get help with your Nexora Earnings account and wallet." }, { property: "og:title", content: "Support — Nexora Earnings" }, { property: "og:description", content: "Get help with your Nexora Earnings account and wallet." }] }),
  component: () => <NexoraApp page="support" />,
});