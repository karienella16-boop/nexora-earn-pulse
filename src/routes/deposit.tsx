import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/deposit")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Add funds — Nexora Earnings" }, { name: "description", content: "Submit a deposit for secure Nexora Earnings verification." }, { property: "og:title", content: "Add funds — Nexora Earnings" }, { property: "og:description", content: "Submit a deposit for secure Nexora Earnings verification." }] }),
  component: () => <NexoraApp page="deposit" />,
});