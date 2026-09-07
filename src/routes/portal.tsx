import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [{ title: "Member portal — Nexora Earnings" }, { name: "description", content: "Track your pending payments, withdrawal requests and Nexora code balance in one place." }, { property: "og:title", content: "Member portal — Nexora Earnings" }, { property: "og:description", content: "Track your pending payments, withdrawal requests and Nexora code balance in one place." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: () => <NexoraApp page="portal" />,
});
