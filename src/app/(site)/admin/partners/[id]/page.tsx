import { notFound } from "next/navigation";
import { AccountProfile } from "@/components/admin/account-profile";
import { loadAccountDossier } from "@/lib/admin/accounts";

export const dynamic = "force-dynamic";

export default async function AdminPartnerProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const account = await loadAccountDossier(id);
  if (!account || account.summary.accountType !== "partner") notFound();
  return <AccountProfile account={account} tab={(await searchParams).tab ?? "overview"} kind="partner" />;
}
