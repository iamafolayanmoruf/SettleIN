import { AdminOverview } from "@/components/admin/overview";
import { loadOverview } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const overview = await loadOverview();
  return <AdminOverview overview={overview} />;
}
