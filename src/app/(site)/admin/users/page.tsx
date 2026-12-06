import { LiveAccounts } from "@/components/admin/live-accounts";
import { DataTable, Panel } from "@/components/admin/ui";
import { loadAccountSummaries } from "@/lib/admin/accounts";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { loadSnapshot } from "@/lib/admin/snapshot";

function when(value: string) {
  return (value || "").slice(0, 16).replace("T", " ") || "—";
}

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const access = await adminAccess();
  if (!canPath("/admin/users", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const [{ connected, accounts }, snapshot] = await Promise.all([loadAccountSummaries(), loadSnapshot()]);
  const members = accounts.filter((account) => account.accountType !== "partner");
  const activity = [
    ...snapshot.accommodation.map((item) => [when(item.createdAt), item.fullName, "Accommodation", item.city, item.status]),
    ...snapshot.pickups.map((item) => [when(item.createdAt), item.passenger, "Airport pickup", item.destination, item.status]),
    ...snapshot.jobs.map((item) => [when(item.createdAt), item.city, "Job request", item.area, "submitted"]),
    ...snapshot.assistance.map((item) => [when(item.createdAt), item.email, "Personal assistance", item.city, "submitted"]),
  ].sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <div className="grid gap-4">
      <LiveAccounts kind="user" connected={connected} accounts={members} assignRoles={access.super} />
      <Panel title="Live activity">
        <p className="mb-3 text-sm leading-6 text-muted">Requests on the site appear here as they are saved. This list refreshes with the dashboard.</p>
        {activity.length === 0 ? <p className="text-sm text-muted">Nothing has been submitted yet.</p> : <DataTable columns={["When", "Person", "Service", "Place", "Status"]} rows={activity} />}
      </Panel>
    </div>
  );
}
