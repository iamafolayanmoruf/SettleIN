import type { Metadata } from "next";
import { KnowledgeHome } from "@/components/knowledge/home";
import { listGuides } from "@/lib/knowledge/repository";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMetadata({
  title: "Knowledge Centre",
  description: "Search practical guides for settling in the UK: arrival, housing, work, banking, healthcare, transport, and the official pages behind them.",
  path: "/knowledge",
});

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const params = await searchParams;
  const guides = await listGuides(false);
  return <KnowledgeHome guides={guides} initialQuery={params.q ?? ""} initialCategory={params.category ?? ""} />;
}
