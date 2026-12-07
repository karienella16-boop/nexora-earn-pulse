import { createFileRoute } from "@tanstack/react-router";
import { NexoraApp } from "@/lib/nexora-app";
import { tutorialsQuery } from "@/lib/tutorials.queries";

export const Route = createFileRoute("/_authenticated/video-tutorials")({
  head: () => ({ meta: [
    { title: "Video Tutorials — Nexora Earnings" },
    { name: "description", content: "Watch Nexora Earnings video tutorials in your personal tutorial centre." },
    { property: "og:title", content: "Video Tutorials — Nexora Earnings" },
    { property: "og:description", content: "Watch Nexora Earnings video tutorials in your personal tutorial centre." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(tutorialsQuery()),
  pendingComponent: () => <div className="grid min-h-screen place-items-center bg-background text-muted-foreground" role="status">Loading video tutorials…</div>,
  component: () => <NexoraApp page="video-tutorials" />,
});