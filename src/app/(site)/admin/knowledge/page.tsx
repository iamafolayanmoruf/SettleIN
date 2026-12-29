import type { Metadata } from "next";
import { KnowledgeDesk } from "@/components/knowledge/admin-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Knowledge desk",
  robots: { index: false, follow: false },
};

export default async function KnowledgeAdminPage() {
  const access = await adminAccess();
  if (!canPath("/admin/knowledge", access.permissions)) return <AccessDenied />;
  return <KnowledgeDesk />;
}
