import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Sign in — Nexora Earnings" }, { name: "description", content: "Securely sign in to your Nexora Earnings wallet." }, { property: "og:title", content: "Sign in — Nexora Earnings" }, { property: "og:description", content: "Securely sign in to your Nexora Earnings wallet." }] }),
  component: () => <NexoraApp page="login" />,
});