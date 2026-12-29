import { AdminOverview } from "@/components/admin/overview";
import { loadAdminAnalytics } from "@/lib/admin/analytics";
import { adminAccess } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const [analytics, access] = await Promise.all([loadAdminAnalytics("30d"), adminAccess()]);
  return <AdminOverview initial={analytics} permissions={access.permissions} />;
}
