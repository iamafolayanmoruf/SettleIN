import type { Metadata } from "next";
import { KnowledgeDesk } from "@/components/knowledge/admin-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Knowledge desk",
  robots: { index: false, follow: false },
};

export default async function KnowledgeAdminPage() {
  const access = await adminAccess();
  if (!canPath("/admin/knowledge", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  return <KnowledgeDesk />;
}
