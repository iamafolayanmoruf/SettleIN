import { LiveAccounts } from "@/components/admin/live-accounts";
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
    </div>
  );
}
