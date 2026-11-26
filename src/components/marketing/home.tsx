import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Check,
  House,
  Landmark,
  Plane,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { articles, journey, prompts, providers, services, steps, trust, withUs, withoutUs } from "@/content/site";
import { ButtonLink } from "@/components/ui/button";
import { PhonePreview, StatBand, TestimonialCarousel } from "./interactive";
import { NewsletterForm } from "./forms";

const floaters = [
  { label: "Airport Pickup", icon: Plane, className: "-left-8 top-8" },
  { label: "Jobs", icon: Briefcase, className: "-right-6 top-16 float-delay" },
  { label: "Accommodation", icon: House, className: "-left-10 bottom-24" },
  { label: "Banking", icon: Landmark, className: "-right-8 bottom-28 float-delay" },
];

const chips = ["Healthcare", "Transport", "AI Guide", "Community"];

export function HomePage() {
  return (
    <>
      <section className="hero-wash px-5 pb-16 pt-28 md:px-8 md:pb-24 md:pt-36">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1 text-sm font-medium">
              <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
              For every legal newcomer to the UK
            </p>
            <h1 className="mt-6 max-w-xl text-4xl font-semibold tracking-[-0.045em] text-balance sm:text-6xl sm:leading-[1.02]">
              Everything You Need to Settle in the UK—All in One Place.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-muted">
              SettleIn helps students, skilled workers, families and other newcomers settle with confidence. Trusted guidance and verified services, instead of a hundred open tabs.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/get-started">Get Started</ButtonLink>
              <ButtonLink href="/partner" variant="secondary">
                Become a Partner
              </ButtonLink>
            </div>
            <ul className="mt-8 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <li key={chip} className="rounded-full bg-card px-3 py-1.5 text-sm font-medium">
                  {chip}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative">
            {floaters.map((item) => (
              <div
                key={item.label}
                className={`float-slow absolute z-10 hidden items-center gap-2 rounded-2xl border border-border bg-background/90 px-3 py-2 text-sm font-medium shadow-lg backdrop-blur lg:flex ${item.className}`}
              >
                <item.icon className="h-4 w-4 text-primary" aria-hidden="true" />
                {item.label}
              </div>
            ))}
            <div className="rounded-[1.8rem] border border-border bg-background/90 p-4 shadow-[0_30px_80px_-36px_rgba(15,23,42,0.45)] backdrop-blur">
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-sm font-semibold">Your first month</p>
                <span className="rounded-full bg-accent/15 px-2 py-1 text-xs font-semibold text-accent">On track</span>
              </div>
              <div className="mt-3 rounded-2xl bg-card p-4">
                <p className="text-sm text-muted">Good evening, Amara</p>
                <p className="mt-1 text-lg font-semibold">6 of 14 steps done</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-background">
                  <div className="h-full w-[43%] rounded-full bg-primary" />
                </div>
              </div>
              <ul className="mt-3 grid gap-2">
                {[
                  ["Heathrow T5 pickup", "Thursday, 18:40"],
                  ["GP registration", "Form ready"],
                  ["Starter bank account", "2 documents left"],
                ].map(([title, meta]) => (
                  <li key={title} className="flex items-center justify-between rounded-2xl border border-border px-3 py-3 text-sm">
                    <span className="font-medium">{title}</span>
                    <span className="text-muted">{meta}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-border px-5 py-8 md:px-8" aria-label="Trust">
        <ul className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          <p className="text-sm font-semibold text-primary">Services</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight md:text-5xl">The practical things, in one place.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">From the airport to a tax code. Each guide tells you what to do, and which partner can help if you want a person.</p>
          <ul className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {services
              .filter((service) =>
                [
                  "airport-pickup",
                  "accommodation",
                  "jobs",
                  "banking",
                  "healthcare",
                  "ni-number",
                  "tax",
                  "transport",
                  "restaurants",
                  "groceries",
                  "student-hub",
                  "explore",
                  "community",
                  "assistants",
                  "ai-assistant",
                ].includes(service.slug),
              )
              .map((service) => (
              <li key={service.slug}>
                <Link
                  href={`/services#${service.slug}`}
                  className="group flex h-full flex-col rounded-[1.5rem] border border-border bg-card p-6 transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-30px_rgba(37,99,235,0.55)]"
                >
                  <BadgeCheck className="h-5 w-5 text-primary" aria-hidden="true" />
                  <h3 className="mt-4 text-lg font-semibold">{service.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-muted">{service.description}</p>
                  <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Learn more
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="why" className="px-5 pb-20 md:px-8">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[2rem] border border-border md:grid-cols-2">
          <div className="bg-card p-8 md:p-10">
            <h2 className="text-2xl font-semibold">Without SettleIn</h2>
            <ul className="mt-6 grid gap-3">
              {withoutUs.map((item) => (
                <li key={item} className="flex items-center gap-3 text-muted">
                  <X className="h-4 w-4 text-danger" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-primary p-8 text-primary-foreground md:p-10">
            <h2 className="text-2xl font-semibold">With SettleIn</h2>
            <ul className="mt-6 grid gap-3">
              {withUs.map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="how" className="px-5 py-8 md:px-8 md:py-16">
        <div className="relative mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">How it works</h2>
          <div className="draw-line absolute left-[12%] right-[12%] top-[7.5rem] hidden h-px bg-primary/50 md:block" />
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-[1.5rem] border border-border bg-background p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="journey" className="px-5 py-16 md:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">Your settlement, in order.</h2>
          <ol className="relative mt-10 grid gap-6 border-l border-border pl-6">
            {journey.map((item) => (
              <li key={item.title} className="relative">
                <span className="absolute -left-[1.85rem] top-1 h-3 w-3 rounded-full bg-primary" aria-hidden="true" />
                <h3 className="text-xl font-semibold">{item.title}</h3>
                <p className="mt-2 max-w-2xl text-muted">{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-5 py-8 md:px-8">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">People you can book.</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">A preview of the marketplace. Names here are illustrative partners, shown the way a live profile will look.</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => (
              <li key={provider.name} className="rounded-[1.5rem] border border-border bg-card p-5 transition hover:-translate-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{provider.role}</p>
                <h3 className="mt-2 text-lg font-semibold">{provider.name}</h3>
                <p className="mt-1 text-sm text-muted">
                  {provider.city} · {provider.note}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 py-16 md:px-8">
        <div className="mx-auto grid max-w-6xl gap-8 rounded-[2rem] border border-border bg-card p-6 md:grid-cols-2 md:p-10">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI relocation assistant
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight">Ask the question you were going to Google at midnight.</h2>
            <p className="mt-4 text-muted">Answers stay general, show the official source, and hand you to a regulated professional when the question is about your case.</p>
          </div>
          <div className="rounded-[1.5rem] bg-background p-4" aria-label="Sample conversation">
            {prompts.map((prompt, index) => (
              <div key={prompt} className={index % 2 ? "mt-3 ml-8" : "mt-3 mr-8"}>
                <p className={`rounded-2xl px-4 py-3 text-sm ${index % 2 ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                  {index % 2 ? "Here is the official route, and what can wait until it arrives." : prompt}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-16 md:px-8">
        <div className="mx-auto max-w-6xl">
          <TestimonialCarousel />
        </div>
      </section>

      <StatBand />

      <section id="app" className="px-5 py-20 md:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">The app, when you are ready to carry the plan.</h2>
            <p className="mt-4 text-lg text-muted">Onboarding, your dashboard, the checklist, bookings and the assistant. iOS and Android are on the way. The web plan starts now.</p>
          </div>
          <PhonePreview />
        </div>
      </section>

      <section className="px-5 pb-8 md:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-[2rem] bg-primary px-8 py-10 text-primary-foreground md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Earn by helping someone land well.</h2>
            <p className="mt-2 max-w-xl text-primary-foreground/85">Drivers, assistants, tutors, recruiters, lawyers and accountants. Join the network.</p>
          </div>
          <ButtonLink href="/partner" variant="secondary">
            Join our network
          </ButtonLink>
        </div>
      </section>

      <section className="px-5 py-16 md:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl font-semibold tracking-tight">Latest relocation guides</h2>
            <Link href="/blog" className="text-sm font-semibold text-primary">
              All articles
            </Link>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {articles.slice(0, 3).map((article) => (
              <li key={article.slug}>
                <Link href={`/blog/${article.slug}`} className="block h-full rounded-[1.5rem] border border-border bg-card p-6 transition hover:-translate-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">{article.category}</p>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight">{article.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-muted">{article.excerpt}</p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 pb-20 md:px-8">
        <div className="mx-auto max-w-6xl">
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}
