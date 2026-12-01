import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articles, getArticle } from "@/content/site";
import { siteName } from "@/lib/seo";

export function generateStaticParams() {
  return articles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) return { title: "Article" };
  return {
    title: article.title,
    description: article.excerpt,
    alternates: { canonical: `/blog/${article.slug}` },
    openGraph: { title: article.title, description: article.excerpt, type: "article" },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt,
    datePublished: article.date,
    author: { "@type": "Organization", name: siteName },
  };

  return (
    <article className="mx-auto max-w-3xl px-5 pb-20 pt-32 md:px-8 md:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <p className="text-sm font-semibold text-primary">
        {article.category} · {article.read}
      </p>
      <h1 className="mt-4 text-4xl font-semibold tracking-tight md:text-5xl">{article.title}</h1>
      <p className="mt-4 text-muted">{article.date} · SettlingIN editors</p>
      <div className="mt-10 space-y-5 text-lg leading-8">
        {article.blocks.map((block, index) => {
          if (block.type === "h2") return <h2 key={index} className="pt-4 text-2xl font-semibold tracking-tight">{block.text}</h2>;
          if (block.type === "ul") {
            return (
              <ul key={index} className="list-disc space-y-2 pl-5 text-base text-muted">
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            );
          }
          return <p key={index} className="text-muted">{block.text}</p>;
        })}
      </div>
      <p className="mt-10 text-sm text-muted">
        This is general information, not immigration, tax or legal advice. Check GOV.UK or a regulated adviser for your own case.
      </p>
      <Link href="/blog" className="mt-6 inline-flex font-semibold text-primary">
        Back to guides
      </Link>
    </article>
  );
}
