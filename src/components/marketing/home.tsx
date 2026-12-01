import Link from "next/link";
import { articles, bookings, faqs, services, spotlight, stats, steps, stories, trust } from "@/content/site";
import { ButtonLink } from "@/components/ui/button";
import { FaqAccordion } from "./faq-accordion";
import { NewsletterForm } from "./forms";
import { ServiceIcon } from "./service-icon";

const labels: Record<string, string> = {
  banking: "UK Banking Guide",
  "ni-number": "National Insurance",
  tax: "Tax Guidance",
  healthcare: "Healthcare",
  transport: "Public Transport",
  groceries: "Grocery Guide",
};

const pillars = [
  {
    title: "Arrive",
    body: "A named driver at the terminal, a first-night address, and the documents that stay in your cabin bag.",
    href: "/services#airport-pickup",
  },
  {
    title: "Settle",
    body: "Bank, GP, National Insurance and a room you have actually checked, in an order that holds.",
    href: "/services#banking",
  },
  {
    title: "Belong",
    body: "Work that matches your visa, a community nearby, and a plan for the month after the first one.",
    href: "/services#jobs",
  },
];

export function HomePage() {
  const cards = spotlight
    .map((slug) => services.find((service) => service.slug === slug))
    .filter((service) => service !== undefined);

  return (
    <>
      <section className="bg-background px-5 pb-8 pt-28 md:px-8 md:pt-32">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-6">
          <div className="max-w-xl py-6 lg:py-16">
            <h1 className="text-5xl font-bold leading-[1.02] tracking-[-0.05em] text-balance md:text-7xl">
              Move to the UK with confidence.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-8 text-muted">
              Everything you need to settle comfortably in the United Kingdom, from airport pickup and accommodation to jobs, banking, healthcare and trusted local support.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/get-started">Get Started</ButtonLink>
              <ButtonLink href="/partner" variant="secondary">
                Become a Partner
              </ButtonLink>
            </div>
          </div>
          <div className="flex min-h-[520px] items-center justify-center rounded-[2.5rem] bg-lavender px-6 py-12">
            <SettlementPhone />
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-background px-5 py-8 md:px-8" aria-label="Trust">
        <ul className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.label}>
              <p className="text-3xl font-bold tracking-tight">
                {stat.value.toLocaleString("en-GB")}
                {stat.suffix}
              </p>
              <p className="mt-1 text-sm text-muted">{stat.label}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-background px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-3">
          {pillars.map((pillar) => (
            <div key={pillar.title}>
              <h2 className="text-4xl font-bold tracking-[-0.04em]">{pillar.title}</h2>
              <p className="mt-4 text-base leading-7 text-muted">{pillar.body}</p>
              <Link href={pillar.href} className="mt-5 inline-flex text-sm font-semibold text-primary">
                Learn more
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section id="services" className="bg-card px-5 py-20 md:px-8 md:py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-xl text-4xl font-bold tracking-[-0.04em] md:text-5xl">One place for the practical things.</h2>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/services#${service.slug}`}
                  className="flex h-full flex-col rounded-[1.75rem] bg-background p-6 transition duration-200 hover:-translate-y-1"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender text-primary">
                    <ServiceIcon slug={service.slug} className="h-5 w-5" />
                  </span>
                  <h3 className="mt-6 text-xl font-bold tracking-tight">{labels[service.slug] ?? service.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted">{service.description}</p>
                  <span className="mt-6 text-sm font-semibold text-primary">Learn more</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how" className="bg-background px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-lg text-4xl font-bold tracking-[-0.04em] md:text-5xl">Three steps. Then a plan.</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-[1.75rem] bg-lavender p-7">
                <p className="text-sm font-semibold text-primary">0{index + 1}</p>
                <h3 className="mt-4 text-2xl font-bold tracking-tight">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-background px-5 pb-20 md:px-8">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[2rem] border border-border md:grid-cols-2">
          <div className="p-8 md:p-10">
            <h2 className="text-2xl font-bold">Without SettlingIN</h2>
            <ul className="mt-6 grid gap-4 text-sm text-muted">
              {["Searching hundreds of websites", "Confusing UK systems", "Scams and wrong information", "Stress"].map((item) => (
                <li key={item} className="border-b border-border pb-4">
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-lavender p-8 md:p-10">
            <h2 className="text-2xl font-bold">With SettlingIN</h2>
            <ul className="mt-6 grid gap-4 text-sm">
              {["Everything in one place", "Trusted guidance", "Verified partners", "A personal settlement plan"].map((item) => (
                <li key={item} className="border-b border-primary/15 pb-4 font-medium">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="journey" className="bg-card px-5 py-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-4xl font-bold tracking-[-0.04em]">From the flight to fully settled.</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-5">
            {["Before You Fly", "Arrival Day", "First Week", "First Month", "Fully Settled"].map((title, index) => (
              <li key={title} className="rounded-[1.5rem] bg-background p-5">
                <p className="text-sm font-semibold text-primary">0{index + 1}</p>
                <p className="mt-3 font-bold">{title}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-background px-5 py-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-md text-4xl font-bold tracking-[-0.04em]">Book trusted local services.</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bookings.slice(0, 8).map((person) => (
              <li key={person.role} className="rounded-[1.75rem] bg-card p-5">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-lavender font-bold text-primary">{person.mark}</span>
                <p className="mt-4 text-sm font-semibold text-primary">{person.role}</p>
                <h3 className="mt-1 font-bold">{person.name}</h3>
                <p className="mt-2 text-sm text-muted">
                  {person.rating} · From {person.price}
                </p>
                <Link href="/get-started" className="mt-4 inline-flex text-sm font-semibold text-primary">
                  Book now
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-background px-5 pb-8 md:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[2.5rem] bg-lavender px-6 py-12 md:grid-cols-2 md:px-12">
          <div>
            <h2 className="text-4xl font-bold tracking-[-0.04em] md:text-5xl">The plan, on your phone.</h2>
            <p className="mt-4 max-w-md text-lg leading-8 text-muted">Dashboard, bookings, checklist and the assistant. The apps are on the way. Start the plan on the web today.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <span className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Coming soon on the App Store</span>
              <span className="inline-flex min-h-12 items-center rounded-full bg-background px-5 text-sm font-semibold">Coming soon on Google Play</span>
            </div>
          </div>
          <SettlementPhone />
        </div>
      </section>

      <section className="bg-background px-5 py-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-4xl font-bold tracking-[-0.04em]">People who arrived with a plan.</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-2">
            {stories.map((story) => (
              <li key={story.name} className="rounded-[1.75rem] bg-card p-7">
                <p className="text-lg font-medium leading-8">“{story.quote}”</p>
                <p className="mt-6 text-sm font-semibold">
                  {story.name}
                  <span className="font-normal text-muted"> · {story.role}, {story.city}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-card px-5 py-16 md:px-8">
        <ul className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {trust.map((item) => (
            <li key={item.title}>
              <p className="font-bold">{item.title}</p>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-background px-5 py-20 md:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <h2 className="text-4xl font-bold tracking-[-0.04em]">Questions, answered plainly.</h2>
          <FaqAccordion items={faqs.slice(0, 5)} />
        </div>
      </section>

      <section className="bg-background px-5 pb-16 md:px-8">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-4">
          <h2 className="text-4xl font-bold tracking-[-0.04em]">Guides for the move.</h2>
          <Link href="/blog" className="text-sm font-semibold text-primary">
            All articles
          </Link>
        </div>
        <ul className="mx-auto mt-8 grid max-w-6xl gap-4 md:grid-cols-3">
          {articles.slice(0, 3).map((article) => (
            <li key={article.slug}>
              <Link href={`/blog/${article.slug}`} className="block h-full rounded-[1.75rem] bg-card p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{article.category}</p>
                <h3 className="mt-3 text-xl font-bold tracking-tight">{article.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{article.excerpt}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-background px-5 pb-24 md:px-8">
        <div className="mx-auto max-w-6xl">
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

function SettlementPhone() {
  const rows = [
    ["Airport pickup", "Confirmed"],
    ["Accommodation", "2 viewings"],
    ["GP registration", "Form ready"],
    ["Bank account", "2 documents"],
  ];
  return (
    <div className="w-[260px] rounded-[2rem] border border-white/40 bg-background p-3 shadow-[0_30px_60px_-36px_rgba(74,29,150,0.45)]">
      <div className="rounded-[1.5rem] bg-card p-4">
        <div className="mx-auto h-4 w-20 rounded-full bg-border" />
        <p className="mt-4 text-xs font-semibold text-muted">Your settlement</p>
        <p className="mt-1 text-2xl font-bold tracking-tight">6 of 14</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background">
          <div className="h-full w-[43%] rounded-full bg-primary" />
        </div>
        <ul className="mt-4 grid gap-2">
          {rows.map(([title, meta]) => (
            <li key={title} className="flex items-center justify-between rounded-xl bg-background px-3 py-2 text-xs">
              <span className="font-semibold">{title}</span>
              <span className="text-muted">{meta}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
