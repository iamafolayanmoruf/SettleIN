import { ShieldCheck, Star } from "lucide-react";
import Link from "next/link";
import {
  aiQuestions,
  articles,
  bookings,
  faqs,
  journey,
  partnerRoles,
  services,
  spotlight,
  steps,
  stories,
  trust,
} from "@/content/site";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { FaqAccordion } from "./faq-accordion";
import { NewsletterForm } from "./forms";
import { PhonePreview, StatBand } from "./interactive";
import { JourneyRoadmap } from "./journey-roadmap";
import { Reveal } from "./reveal";
import { ServiceIcon } from "./service-icon";

const labels: Record<string, string> = {
  banking: "UK Banking Guide",
  "ni-number": "National Insurance Guide",
  tax: "Tax Guidance",
  healthcare: "Healthcare",
  transport: "Public Transport",
  groceries: "Grocery Guide",
};

const floaters = [
  { label: "Driver confirmed", className: "-left-6 top-8" },
  { label: "GP form ready", className: "-right-4 top-24 float-delay" },
  { label: "6 of 14 steps", className: "-left-8 bottom-16" },
];

const tasks = [
  ["Airport Pickup", "Thursday, 18:40"],
  ["Accommodation", "Two viewings"],
  ["Job Search", "3 matches"],
  ["GP Registration", "Form ready"],
  ["Bank Account", "2 documents"],
  ["National Insurance", "Apply after arrival"],
  ["Community", "Leeds circle"],
];

export function HomePage() {
  const cards = spotlight
    .map((slug) => services.find((service) => service.slug === slug))
    .filter((service) => service !== undefined);

  return (
    <>
      <section className="hero-wash px-5 pb-20 pt-28 md:px-8 md:pb-28 md:pt-36">
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <Reveal>
            <Badge>For every legal newcomer</Badge>
            <h1 className="mt-6 max-w-xl text-5xl font-semibold tracking-[-0.045em] text-balance sm:text-6xl sm:leading-[1.02] lg:text-7xl">
              Move to the UK with Confidence.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
              Everything you need to settle comfortably in the United Kingdom—from airport pickup and accommodation to jobs, banking, healthcare and trusted local support—all in one place.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/get-started">Get Started</ButtonLink>
              <ButtonLink href="/partner" variant="secondary">
                Become a Partner
              </ButtonLink>
            </div>
          </Reveal>
          <Reveal className="relative lg:pl-6">
            {floaters.map((item) => (
              <div
                key={item.label}
                className={`float-slow absolute z-10 hidden items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2 text-sm font-medium shadow-[0_16px_40px_-24px_rgba(42,16,84,0.45)] lg:flex ${item.className}`}
              >
                <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                {item.label}
              </div>
            ))}
            <div className="rounded-[2rem] border border-border bg-background p-5 shadow-[0_30px_80px_-40px_rgba(42,16,84,0.35)] md:p-6">
              <div className="flex items-center justify-between">
                <p className="font-heading text-sm font-semibold">Your settlement</p>
                <span className="rounded-full bg-lavender px-2.5 py-1 text-xs font-semibold text-primary">On track</span>
              </div>
              <div className="mt-4">
                <div className="flex items-end justify-between">
                  <p className="text-sm text-muted">Settlement progress</p>
                  <p className="text-sm font-semibold">43%</p>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-card">
                  <div className="h-full w-[43%] rounded-full bg-primary" />
                </div>
              </div>
              <ul className="mt-4 grid gap-2">
                {tasks.map(([title, meta]) => (
                  <li key={title} className="flex items-center justify-between rounded-2xl bg-card px-3 py-3 text-sm">
                    <span className="font-medium">{title}</span>
                    <span className="text-muted">{meta}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-b border-border px-5 py-10 md:px-8" aria-label="Trust">
        <ul className="mx-auto grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {trust.map((item) => (
            <li key={item.title} className="flex gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section id="services" className="px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <p className="text-sm font-semibold text-primary">Services</p>
            <h2 className="mt-3 max-w-2xl text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Everything the move actually asks of you.</h2>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">Large enough to understand at a glance. Precise enough to book, or to do yourself with the official page beside you.</p>
          </Reveal>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/services#${service.slug}`}
                  className="group flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-32px_rgba(74,29,150,0.45)]"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender text-primary">
                    <ServiceIcon slug={service.slug} className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 text-xl font-semibold tracking-tight">{labels[service.slug] ?? service.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted">{service.description}</p>
                  <span className="mt-6 text-sm font-semibold text-primary">Learn more</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how" className="bg-lavender px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-xl text-4xl font-semibold tracking-[-0.04em] md:text-5xl">How it works</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-[1.75rem] bg-background p-6 md:p-8">
                <StepArt index={index} />
                <p className="mt-6 text-sm font-semibold text-primary">Step {index + 1}</p>
                <h3 className="mt-2 text-2xl font-semibold tracking-tight">{step.title}</h3>
                <p className="mt-3 text-sm leading-6 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="journey" className="px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-2xl text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Your settlement, in order.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">Five stages. Hover one to see what we help you prepare.</p>
          <div className="mt-10">
            <JourneyRoadmap />
          </div>
          <p className="sr-only">{journey.map((item) => item.title).join(", ")}</p>
        </div>
      </section>

      <section className="bg-lavender px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="max-w-xl text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Book trusted local services.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">Verified profiles, a visible price, and a rating from people who already arrived. Names here show how a live profile will look.</p>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {bookings.map((person) => (
              <li key={person.name + person.role} className="flex flex-col rounded-[1.75rem] bg-background p-5">
                <div className="flex items-center gap-4">
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-lavender font-heading text-lg font-semibold text-primary">
                    {person.mark}
                  </span>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">{person.role}</p>
                    <h3 className="mt-1 text-lg font-semibold">{person.name}</h3>
                    <p className="text-sm text-muted">{person.area}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star className="h-4 w-4 fill-primary text-primary" aria-hidden="true" />
                    {person.rating}
                  </span>
                  <span className="text-muted">From {person.price}</span>
                </div>
                <ButtonLink href="/get-started" variant="secondary" className="mt-5 w-full">
                  Book now
                </ButtonLink>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-primary">AI assistant</p>
            <h2 className="mt-3 text-4xl font-semibold tracking-[-0.04em] md:text-5xl">Ask the question you were going to search at midnight.</h2>
            <p className="mt-4 text-lg leading-8 text-muted">Answers stay general, show the official source, and hand you to a regulated professional when the question is about your case.</p>
          </div>
          <div className="rounded-[1.75rem] border border-border bg-card p-4 md:p-6" aria-label="Sample conversation">
            {aiQuestions.map((question) => (
              <div key={question} className="mt-3 first:mt-0">
                <p className="mr-10 rounded-2xl bg-background px-4 py-3 text-sm">{question}</p>
                <p className="ml-10 mt-2 rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground">Here is the official route, and what can wait until it arrives.</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-lavender px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">People who arrived with a plan.</h2>
          <ul className="mt-12 grid gap-4 md:grid-cols-2">
            {stories.map((story) => (
              <li key={story.name} className="rounded-[1.75rem] bg-background p-6 md:p-8">
                <p className="text-xl font-medium leading-snug tracking-tight">“{story.quote}”</p>
                <div className="mt-6 flex items-center gap-3">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {story.name.slice(0, 1)}
                  </span>
                  <div>
                    <p className="font-semibold">{story.name}</p>
                    <p className="text-sm text-muted">
                      {story.role} · {story.city}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <StatBand />

      <section id="app" className="px-5 py-20 md:px-8 md:py-28">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <h2 className="text-4xl font-semibold tracking-[-0.04em] md:text-5xl">The plan, in your pocket.</h2>
            <p className="mt-4 text-lg leading-8 text-muted">Dashboard, airport booking, accommodation, checklist, community, notifications and the assistant. The apps are on the way. The web plan starts now.</p>
          </div>
          <PhonePreview />
        </div>
      </section>

      <section className="px-5 pb-8 md:px-8">
        <div className="mx-auto max-w-6xl rounded-[2rem] bg-primary px-6 py-10 text-primary-foreground md:px-10 md:py-14">
          <h2 className="max-w-xl text-4xl font-semibold tracking-[-0.04em]">Become a partner.</h2>
          <p className="mt-3 max-w-2xl text-primary-foreground/80">Drivers, tutors, assistants, lawyers, recruiters, agents, accountants, cleaners, movers and coaches. You keep your rate. We review who is allowed on the platform.</p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {partnerRoles.map((role) => (
              <li key={role.title} className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold">
                {role.title}
              </li>
            ))}
          </ul>
          <ButtonLink href="/partner" variant="secondary" className="mt-8 bg-background">
            Join our network
          </ButtonLink>
        </div>
      </section>

      <section className="px-5 py-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-4xl font-semibold tracking-[-0.04em]">Guides for the move.</h2>
            <Link href="/blog" className="text-sm font-semibold text-primary">
              All articles
            </Link>
          </div>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {articles.slice(0, 3).map((article) => (
              <li key={article.slug}>
                <Link href={`/blog/${article.slug}`} className="block h-full rounded-[1.75rem] border border-border bg-card p-6 transition duration-300 hover:-translate-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{article.category}</p>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight">{article.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted">{article.excerpt}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 pb-20 md:px-8">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
          <div>
            <h2 className="text-4xl font-semibold tracking-[-0.04em]">Questions, answered plainly.</h2>
            <p className="mt-4 text-lg text-muted">A short set. The help centre holds the rest, with the official source when a rule is personal.</p>
          </div>
          <FaqAccordion items={faqs.slice(0, 6)} />
        </div>
      </section>

      <section className="px-5 pb-24 md:px-8">
        <div className="mx-auto max-w-6xl">
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

function StepArt({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 320 140" className="h-28 w-full" aria-hidden="true">
      <rect x="0" y="0" width="320" height="140" rx="24" className="fill-lavender" />
      {index === 0 ? (
        <>
          <rect x="36" y="36" width="120" height="68" rx="16" className="fill-background" />
          <path d="M52 62h72M52 78h48" className="stroke-primary" strokeWidth="4" strokeLinecap="round" />
          <circle cx="214" cy="70" r="28" className="fill-primary" />
          <path d="M204 70h20M214 60v20" className="stroke-primary-foreground" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : null}
      {index === 1 ? (
        <>
          <circle cx="78" cy="70" r="26" className="fill-primary" />
          <path d="M118 70h90" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
          <rect x="200" y="42" width="78" height="56" rx="16" className="fill-background" />
          <path d="M216 64h46M216 78h30" className="stroke-foreground" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : null}
      {index === 2 ? (
        <>
          <rect x="40" y="34" width="240" height="72" rx="18" className="fill-background" />
          <path d="M62 62h20M96 62h120" className="stroke-primary" strokeWidth="4" strokeLinecap="round" />
          <path d="M62 82h20M96 82h80" className="stroke-accent" strokeWidth="4" strokeLinecap="round" />
        </>
      ) : null}
    </svg>
  );
}
