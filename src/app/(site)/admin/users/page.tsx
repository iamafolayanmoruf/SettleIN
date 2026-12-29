import { LiveAccounts } from "@/components/admin/live-accounts";
import { loadAccountSummaries } from "@/lib/admin/accounts";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const access = await adminAccess();
  if (!canPath("/admin/users", access.permissions)) return <AccessDenied />;
  const { connected, accounts } = await loadAccountSummaries();
  const members = accounts.filter((account) => account.accountType !== "partner");
  return <LiveAccounts kind="user" connected={connected} accounts={members} assignRoles={access.super} />;
}
