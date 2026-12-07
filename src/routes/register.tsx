import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/register")({
  head: () => ({ meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: "Create an account — Nexora Earnings" }, { name: "description", content: "Create a secure Nexora Earnings wallet account." }, { property: "og:title", content: "Create an account — Nexora Earnings" }, { property: "og:description", content: "Create a secure Nexora Earnings wallet account." }] }),
  component: () => <NexoraApp page="register" />,
});