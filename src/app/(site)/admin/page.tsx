import { AdminOverview } from "@/components/admin/overview";
import { loadSnapshot } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const snapshot = await loadSnapshot();
  return <AdminOverview snapshot={snapshot} />;
}
