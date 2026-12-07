import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/nexora-code")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Nexora Code — Nexora Earnings" }, { name: "description", content: "Review additional withdrawal verification information for Nexora Earnings." }, { property: "og:title", content: "Nexora Code — Nexora Earnings" }, { property: "og:description", content: "Review additional withdrawal verification information for Nexora Earnings." }] }),
  component: () => <NexoraApp page="nexora-code" />,
});