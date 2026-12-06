import { notFound } from "next/navigation";
import { AccountProfile } from "@/components/admin/account-profile";
import { loadAccountDossier } from "@/lib/admin/accounts";
import { staffByEmail } from "@/lib/admin/desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function AdminPartnerProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const access = await adminAccess();
  if (!canPath("/admin/partners", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const { id } = await params;
  const account = await loadAccountDossier(id);
  if (!account || account.summary.accountType !== "partner") notFound();
  const staff = await staffByEmail(account.summary.email);
  return <AccountProfile account={account} tab={(await searchParams).tab ?? "overview"} kind="partner" assignRoles={access.super} adminRole={staff?.role ?? ""} adminStatus={staff?.status ?? ""} />;
}
