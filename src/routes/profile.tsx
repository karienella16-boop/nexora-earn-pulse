import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Profile — Nexora Earnings" }, { name: "description", content: "Manage your Nexora Earnings profile information." }, { property: "og:title", content: "Profile — Nexora Earnings" }, { property: "og:description", content: "Manage your Nexora Earnings profile information." }] }),
  component: () => <NexoraApp page="profile" />,
});