import type { Metadata } from "next";
import { features } from "@/content/site";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Features",
  description: "A personal relocation plan, verified bookings, an assistant with sources, scam checks and a UK CV — in one SettlingIN account.",
  path: "/features",
});

export default function FeaturesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Features"
        title="Everything the first month actually needs."
        lead="Not a directory of links. A plan, a marketplace, and an assistant that knows when to stop."
      />
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <ol className="grid gap-8">
          {features.map((feature, index) => (
            <li
              key={feature.title}
              className="grid items-center gap-6 rounded-[1.75rem] border border-border bg-card p-6 md:grid-cols-2 md:p-10"
            >
              <div className={index % 2 ? "md:order-2" : ""}>
                <p className="text-sm font-semibold text-primary">0{index + 1}</p>
                <h2 className="mt-2 text-3xl font-semibold tracking-tight">{feature.title}</h2>
                <p className="mt-3 text-muted">{feature.body}</p>
                <ul className="mt-4 grid gap-2 text-sm">
                  {feature.points.map((point) => (
                    <li key={point} className="rounded-full bg-background px-3 py-2">
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[1.5rem] bg-ink p-5 text-white" aria-hidden="true">
                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs uppercase tracking-wide text-sky">SettlingIN</p>
                  <p className="mt-3 text-xl font-semibold">{feature.title}</p>
                  <div className="mt-4 h-2 rounded-full bg-white/10">
                    <div className="h-full w-2/3 rounded-full bg-sky" />
                  </div>
                  <div className="mt-4 grid gap-2">
                    {feature.points.map((point) => (
                      <p key={point} className="rounded-xl bg-white/10 px-3 py-2 text-sm">
                        {point}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
