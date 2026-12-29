import { loadAccountSummaries } from "@/lib/admin/accounts";
import { adminAccess, hasPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const kind = new URL(request.url).searchParams.get("kind") === "partner" ? "partner" : "user";
  const needed = kind === "partner" ? "partners" : "users";
  if (!access.super && !hasPermission(access.permissions, needed)) return Response.json({ message: "Your role cannot do that." }, { status: 403 });
  const { accounts } = await loadAccountSummaries();
  const rows = accounts
    .filter((account) => (kind === "partner" ? account.accountType === "partner" : account.accountType !== "partner"))
    .slice(0, 200)
    .map((account) => ({
      id: account.id,
      name: account.name,
      email: account.email,
      phone: account.phone,
      city: account.city,
      status: account.status,
      verification: account.verification,
      partnerRole: account.partnerRole,
      requests: account.requests,
    }));
  return Response.json({ accounts: rows });
}
