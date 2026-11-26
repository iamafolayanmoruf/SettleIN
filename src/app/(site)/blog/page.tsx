import type { Metadata } from "next";
import { BlogExplorer } from "@/components/marketing/blog-explorer";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Blog",
  description: "Practical guides for settling in the UK: banking, housing, work, healthcare and the first fortnight.",
  path: "/blog",
});

export default function BlogPage() {
  return (
    <>
      <PageHeader
        eyebrow="Journal"
        title="Guides for the move, written in plain English."
        lead="Short enough to use. Careful enough to point at the official page when a rule can change."
      />
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <BlogExplorer />
      </div>
    </>
  );
}
