import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";
export const Route = createFileRoute("/admin/settings/withdrawals")({ component: () => <AdminPage section="settings-withdrawals" /> });