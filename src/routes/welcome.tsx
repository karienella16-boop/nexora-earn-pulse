import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/welcome")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Welcome — Nexora Earnings" }, { name: "description", content: "Your Nexora Earnings account is ready. See your welcome bonus and continue to your dashboard." }, { property: "og:title", content: "Welcome — Nexora Earnings" }, { property: "og:description", content: "Your Nexora Earnings account is ready. See your welcome bonus and continue to your dashboard." }] }),
  component: () => <NexoraApp page="welcome" />,
});
