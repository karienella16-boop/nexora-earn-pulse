import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";

export const Route = createFileRoute("/admin/video-tutorials")({
  head: () => ({ meta: [
    { title: "Video Tutorial Management — Nexora Earnings" },
    { name: "description", content: "Manage Nexora Earnings tutorial videos, thumbnails, publishing, and display order." },
    { property: "og:title", content: "Video Tutorial Management — Nexora Earnings" },
    { property: "og:description", content: "Manage Nexora Earnings tutorial videos, thumbnails, publishing, and display order." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <AdminPage section="video-tutorials" />,
});