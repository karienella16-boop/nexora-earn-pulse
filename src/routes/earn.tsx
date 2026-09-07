import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/earn")({
  head: () => ({ meta: [{ title: "Order car — Nexora Earnings" }, { name: "description", content: "Choose a published Nexora car order plan and see its promotional reward." }, { property: "og:title", content: "Order car — Nexora Earnings" }, { property: "og:description", content: "Choose a published Nexora car order plan and see its promotional reward." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <NexoraApp page="earn" />,
});
