import type { Metadata } from "next";
import { KnowledgeDesk } from "@/components/knowledge/admin-desk";

export const metadata: Metadata = {
  title: "Knowledge desk",
  robots: { index: false, follow: false },
};

export default function KnowledgeAdminPage() {
  return <KnowledgeDesk />;
}
