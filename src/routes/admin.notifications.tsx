import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";

export const Route = createFileRoute("/admin/notifications")({
  head: () => ({
    meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
      { title: "Admin notifications — Nexora Earnings" },
      { name: "description", content: "Register admin devices for phone push alerts on payments, withdrawals and sign-ups." },
      { property: "og:title", content: "Admin notifications — Nexora Earnings" },
      { property: "og:description", content: "Register admin devices for phone push alerts on payments, withdrawals and sign-ups." },
    ],
  }),
  component: () => <AdminPage section="notifications" />,
});
