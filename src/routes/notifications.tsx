import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Notifications — Nexora Earnings" }, { name: "description", content: "See important updates about your Nexora Earnings account." }, { property: "og:title", content: "Notifications — Nexora Earnings" }, { property: "og:description", content: "See important updates about your Nexora Earnings account." }] }),
  component: () => <NexoraApp page="notifications" />,
});