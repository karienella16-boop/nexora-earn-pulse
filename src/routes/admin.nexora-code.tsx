import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";
export const Route = createFileRoute("/admin/nexora-code")({ component: () => <AdminPage section="nexora-code" /> });
