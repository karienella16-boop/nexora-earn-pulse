import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";

export const Route = createFileRoute("/admin/pins")({
  head: () => ({ meta: [
    { title: "PIN Management — Nexora Earnings Admin" },
    { name: "description", content: "Manage Nexora PIN packages, payment confirmations, unique PIN inventory and member purchase histories." },
    { property: "og:title", content: "PIN Management — Nexora Earnings Admin" },
    { property: "og:description", content: "Secure administrator PIN purchase and activation controls." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (search: { purchase?: string }) => search,
  component: () => <AdminPage section="pins" />,
});