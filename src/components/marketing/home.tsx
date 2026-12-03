import Link from "next/link";
import { KnowledgeHome } from "@/components/knowledge/home";
import type { Guide } from "@/lib/knowledge/types";
import { faqs, stats, steps, stories, trust } from "@/content/site";
import { FaqAccordion } from "./faq-accordion";

const pillars = [
  {
    title: "Arrive",
    body: "A named driver at the terminal, a first-night address, and the documents that stay in your cabin bag.",
    href: "/airport-pickup",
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

export function HomePage({ guides }: { guides: Guide[] }) {
  return (
    <>
      <section className="bg-background px-5 pt-16 pb-24 text-center md:pt-28 md:pb-36">
        <p className="text-lg text-muted md:text-xl">The relocation companion for the United Kingdom</p>
        <h1 className="mx-auto mt-8 max-w-5xl text-5xl font-extrabold uppercase leading-[0.92] tracking-[-0.045em] text-foreground sm:text-7xl lg:text-[5.6rem]">
          Everything you need
          <br />
          to settle in the UK
        </h1>
        <p className="mx-auto mt-8 max-w-md text-lg leading-8 text-muted">
          Airport pickup, a place to stay, work, banking and healthcare. All in one place.
        </p>
        <Link href="/download" className="mt-10 inline-flex rounded-2xl bg-primary px-8 py-4 text-base font-semibold text-primary-foreground">
          Download SettlingIN
        </Link>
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

      <section id="knowledge" className="bg-card px-5 py-20 md:px-8 md:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-semibold text-primary">Knowledge Centre</p>
          <h2 className="mt-3 max-w-xl text-4xl font-bold tracking-[-0.04em] md:text-5xl">One place for the practical things.</h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">Search a guide, then go straight to the SettlingIN service that does the next step.</p>
          <div className="mt-10">
            <KnowledgeHome guides={guides} embedded />
          </div>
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
              {["Everything in one place", "Trusted guidance", "Checked services", "A personal settlement plan"].map((item) => (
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

      <section className="bg-background px-5 pb-8 md:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[2.5rem] bg-lavender px-6 py-12 md:grid-cols-2 md:px-12">
          <div>
            <h2 className="text-4xl font-bold tracking-[-0.04em] md:text-5xl">The plan, on your phone.</h2>
            <p className="mt-4 max-w-md text-lg leading-8 text-muted">Dashboard, bookings, checklist and the assistant. The apps are on the way. Start the plan on the web today.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/download" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Coming soon on the App Store</Link>
              <Link href="/download" className="inline-flex min-h-12 items-center rounded-full bg-background px-5 text-sm font-semibold">Coming soon on Google Play</Link>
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
    <div className="float-slow w-[260px] rounded-[2rem] border border-white/40 bg-background p-3 shadow-[0_30px_60px_-36px_rgba(11,99,243,0.35)]">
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
