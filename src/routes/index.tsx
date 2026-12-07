import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
      { title: "Nexora Earnings — Your money. Your momentum." },
      { name: "description", content: "Manage your wallet, eligible rewards, deposits and withdrawals from one simple dashboard." },
      { property: "og:title", content: "Nexora Earnings — Your money. Your momentum." },
      { property: "og:description", content: "A focused wallet for eligible rewards, transparent deposits, and trackable withdrawals." },
    ],
  }),
  component: () => <NexoraApp page="home" />,
});
