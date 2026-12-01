import type { Metadata } from "next";
import Link from "next/link";
import { articles } from "@/content/site";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Resources",
  description: "Guides, the help centre, and the product features newcomers use to settle in the UK.",
  path: "/resources",
});

const links = [
  { href: "/help", title: "Help centre", body: "Answers on airports, housing, work, banking, healthcare and emergencies." },
  { href: "/features", title: "Features", body: "The plan, verified bookings, scam checks and the assistant." },
  { href: "/services", title: "Services", body: "What you can learn, and what you can book." },
  { href: "/blog", title: "Blog", body: "Longer guides for the first fortnight and the first payslip." },
];

export default function ResourcesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Resources"
        title="Read this before you open another tab."
        lead="A short shelf. Official rules still live on GOV.UK and the NHS. We point you there when the answer is personal."
      />
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <ul className="grid gap-4 md:grid-cols-2">
          {links.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="block h-full rounded-[1.75rem] border border-border bg-card p-6 transition hover:-translate-y-1">
                <h2 className="text-2xl font-semibold tracking-tight">{item.title}</h2>
                <p className="mt-3 text-muted">{item.body}</p>
              </Link>
            </li>
          ))}
        </ul>
        <h2 className="mt-16 text-3xl font-semibold tracking-tight">Latest guides</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {articles.slice(0, 3).map((article) => (
            <li key={article.slug}>
              <Link href={`/blog/${article.slug}`} className="block h-full rounded-[1.5rem] bg-lavender p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{article.category}</p>
                <h3 className="mt-3 text-xl font-semibold tracking-tight">{article.title}</h3>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
