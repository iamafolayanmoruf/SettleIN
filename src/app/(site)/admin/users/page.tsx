import { LiveAccounts } from "@/components/admin/live-accounts";
import { loadAccountSummaries } from "@/lib/admin/accounts";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const access = await adminAccess();
  if (!canPath("/admin/users", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const { connected, accounts } = await loadAccountSummaries();
  const members = accounts.filter((account) => account.accountType !== "partner");
  return <LiveAccounts kind="user" connected={connected} accounts={members} assignRoles={access.super} />;
}
