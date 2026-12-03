import { AccountTable } from "@/components/admin/account-table";
import { loadAccountSummaries } from "@/lib/admin/accounts";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const { connected, accounts } = await loadAccountSummaries();
  return <AccountTable kind="user" connected={connected} accounts={accounts.filter((account) => account.accountType === "individual")} />;
}
