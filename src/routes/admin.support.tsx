import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";
export const Route = createFileRoute("/admin/support")({ component: () => <AdminPage section="support" /> });