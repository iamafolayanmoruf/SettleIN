import type { Metadata } from "next";
import Link from "next/link";
import { groups, services } from "@/content/site";
import { PageHeader } from "@/components/marketing/page-header";
import { ServiceIcon } from "@/components/marketing/service-icon";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Services",
  description: "Airport pickup, housing, work, banking, healthcare, community and professional help for people settling in the UK.",
  path: "/services",
});

export default function ServicesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Services"
        title="A marketplace with a point of view."
        lead="Guides tell you the order. Book the parts you do not want to do alone. You always see the price before you book."
      />
      <div className="mx-auto max-w-6xl px-5 py-10 md:px-8">
        <nav aria-label="Service categories" className="sticky top-20 z-30 -mx-5 overflow-x-auto bg-background/90 px-5 py-3 backdrop-blur">
          <ul className="flex gap-2">
            {groups.map((group) => (
              <li key={group.id}>
                <a href={`#${group.id}`} className="inline-flex whitespace-nowrap rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-card">
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {groups.map((group) => (
          <section key={group.id} id={group.id} className="scroll-mt-32 py-10">
            <h2 className="text-3xl font-semibold tracking-tight">{group.title}</h2>
            <p className="mt-2 max-w-2xl text-muted">{group.lead}</p>
            <ul className="mt-6 grid gap-4 md:grid-cols-2">
              {services
                .filter((service) => service.group === group.id)
                .map((service) => (
                  <li id={service.slug} key={service.slug} className="scroll-mt-32 rounded-[1.5rem] border border-border bg-card p-6 transition hover:-translate-y-1">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender text-primary">
                      <ServiceIcon slug={service.slug} className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-xl font-semibold">{service.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted">{service.detail}</p>
                    <Link href={service.slug === "airport-pickup" ? "/airport-pickup" : service.slug === "accommodation" ? "/accommodation" : service.slug === "jobs" ? "/recruitment" : service.slug === "assistants" ? "/assistance" : service.slug === "driving" ? "/driving-lessons" : "/get-started"} className="mt-4 inline-flex text-sm font-semibold text-primary">
                      {service.slug === "airport-pickup" ? "Book a pickup" : service.slug === "accommodation" ? "Request for accommodation" : service.slug === "jobs" ? "Find Recruitment Agency" : service.slug === "assistants" ? "Book an assistant" : service.slug === "driving" ? "Request lessons" : "Learn more"}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
