import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/security")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Security — Nexora Earnings" }, { name: "description", content: "Review the security checks for your Nexora Earnings account." }, { property: "og:title", content: "Security — Nexora Earnings" }, { property: "og:description", content: "Review the security checks for your Nexora Earnings account." }] }),
  component: () => <NexoraApp page="security" />,
});