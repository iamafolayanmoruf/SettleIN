import { AdminOverview } from "@/components/admin/overview";
import { loadDashboard } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const snapshot = await loadDashboard();
  return <AdminOverview snapshot={snapshot} />;
}
