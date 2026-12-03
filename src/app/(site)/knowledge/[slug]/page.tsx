import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideReader } from "@/components/knowledge/reader";
import { getPublishedGuide, listGuides } from "@/lib/knowledge/repository";
import { pageMetadata, siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = await getPublishedGuide(slug);
  if (!guide) return { title: "Guide" };
  return pageMetadata({ title: guide.title, description: guide.excerpt, path: `/knowledge/${guide.slug}` });
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = await getPublishedGuide(slug);
  if (!guide) notFound();
  const guides = await listGuides(false);
  const related = guides.filter((item) => item.slug !== guide.slug && (item.category === guide.category || item.audiences.some((audience) => guide.audiences.includes(audience)))).slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.excerpt,
    dateModified: guide.updated,
    author: { "@type": "Organization", name: guide.author },
    publisher: { "@type": "Organization", name: "SettlingIN" },
    mainEntityOfPage: `${siteUrl}/knowledge/${guide.slug}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <GuideReader guide={guide} related={related} />
    </>
  );
}
