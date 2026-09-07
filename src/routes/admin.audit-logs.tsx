import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";
export const Route = createFileRoute("/admin/audit-logs")({ component: () => <AdminPage section="audit-logs" /> });