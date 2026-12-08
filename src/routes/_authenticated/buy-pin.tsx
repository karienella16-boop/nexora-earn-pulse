import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";
import { pinHistoryOptions } from "@/lib/pins.queries";

export const Route = createFileRoute("/_authenticated/buy-pin")({
  validateSearch: (search: Record<string, unknown>): { purchase?: string } => typeof search["purchase"] === "string" ? { purchase: search["purchase"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(pinHistoryOptions),
  head: () => ({ meta: [
    { title: "Buy PIN — Nexora Earnings" },
    { name: "description", content: "Purchase a unique Nexora PIN after payment confirmation and view your private PIN history and receipts." },
    { property: "og:title", content: "Buy PIN — Nexora Earnings" },
    { property: "og:description", content: "Fixed-price PIN purchases, secure payment confirmation and private purchase history." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <NexoraApp page="buy-pin" />,
});