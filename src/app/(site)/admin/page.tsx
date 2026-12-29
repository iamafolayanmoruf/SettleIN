import { AdminOverview } from "@/components/admin/overview";
import { loadAdminAnalytics } from "@/lib/admin/analytics";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const analytics = await loadAdminAnalytics("30d");
  return <AdminOverview initial={analytics} />;
}
