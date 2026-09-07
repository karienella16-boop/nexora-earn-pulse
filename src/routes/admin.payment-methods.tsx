import { createFileRoute } from "@tanstack/react-router";
import { AdminPage } from "@/lib/nexora-admin";
export const Route = createFileRoute("/admin/payment-methods")({ component: () => <AdminPage section="payment-methods" /> });