import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy Policy — Nexora Earnings" }, { name: "description", content: "Read how Nexora Earnings handles account and wallet information." }, { property: "og:title", content: "Privacy Policy — Nexora Earnings" }, { property: "og:description", content: "Read how Nexora Earnings handles account and wallet information." }] }),
  component: () => <NexoraApp page="privacy" />,
});