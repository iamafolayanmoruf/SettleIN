import { partners } from "@/lib/accommodation/partners";
import { LiveAccounts } from "@/components/admin/live-accounts";
import { DataTable, Panel } from "@/components/admin/ui";
import { loadAccountSummaries } from "@/lib/admin/accounts";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminPartnersPage() {
  const access = await adminAccess();
  if (!canPath("/admin/partners", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const { connected, accounts } = await loadAccountSummaries();
  return (
    <div className="grid gap-4">
      <LiveAccounts kind="partner" connected={connected} accounts={accounts.filter((account) => account.accountType === "partner")} assignRoles={access.super} />
      <Panel title="Directory records">
        <p className="mb-3 text-sm leading-6 text-muted">These names are the matching directory used for accommodation requests. They are not partner accounts, they are not verified, and they have no earnings on file.</p>
        <DataTable columns={["Name", "Category", "Cities"]} rows={partners.map((partner) => [partner.name, partner.kind, partner.cities.join(", ") || "Any city"])} />
      </Panel>
    </div>
  );
}
