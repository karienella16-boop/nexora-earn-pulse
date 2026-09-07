import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/verify-email")({
  head: () => ({ meta: [{ title: "Verify your email — Nexora Earnings" }, { name: "description", content: "Verify your email to unlock your Nexora Earnings wallet." }, { property: "og:title", content: "Verify your email — Nexora Earnings" }, { property: "og:description", content: "Verify your email to unlock your Nexora Earnings wallet." }] }),
  component: () => <NexoraApp page="verify-email" />,
});