import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Terms & Conditions — Nexora Earnings" }, { name: "description", content: "Read the terms for using the Nexora Earnings wallet." }, { property: "og:title", content: "Terms & Conditions — Nexora Earnings" }, { property: "og:description", content: "Read the terms for using the Nexora Earnings wallet." }] }),
  component: () => <NexoraApp page="terms" />,
});