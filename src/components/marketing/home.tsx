"use client";

import { ArrowRight, BadgeCheck, Bot, Briefcase, Building2, Car, Check, Home, Landmark, Plane, Scale, ShieldCheck, Sparkles, Star, UserRound, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import type { Guide } from "@/lib/knowledge/types";
import { stories } from "@/content/site";

const trust = [
  { icon: ShieldCheck, title: "Trusted Partners", body: "We connect you with verified service providers." },
  { icon: Plane, title: "Airport Pickup", body: "Safe, reliable drivers with transparent pricing." },
  { icon: Home, title: "Accommodation Support", body: "Find trusted accommodation partners across the UK." },
  { icon: Sparkles, title: "SettlingAI", body: "Ask questions and receive instant guidance about life in the UK." },
];

const help = [
  { href: "/airport-pickup", icon: Plane, title: "Airport Pickup", body: "Safe, reliable airport transfers." },
  { href: "/accommodation", icon: Home, title: "Accommodation", body: "Get help finding the right place." },
  { href: "/recruitment", icon: Briefcase, title: "Job Support", body: "Discover trusted recruitment agencies." },
  { href: "/knowledge/opening-a-bank-account", icon: Landmark, title: "Banking Guide", body: "Learn how to open a UK bank account." },
  { href: "/dashboard/assistant", icon: Bot, title: "SettlingAI", body: "Get instant answers about life in the UK." },
  { href: "/services#assistants", icon: UserRound, title: "Personal Assistance", body: "Book a local assistant to help you settle in." },
];

const journey = [
  ["Create Account", "/create-account"],
  ["Tell Us About Yourself", "/get-started"],
  ["Book Airport Pickup", "/airport-pickup"],
  ["Find Accommodation", "/accommodation"],
  ["Open a UK Bank Account", "/knowledge/opening-a-bank-account"],
  ["Register with a GP", "/knowledge/register-with-a-gp"],
  ["Connect with Recruitment Agencies", "/recruitment"],
  ["Settle Into Your New Life", "/knowledge/first-fortnight"],
] as const;

const preview = [
  { slug: "opening-a-bank-account", image: "/marketing/guide-bank.jpg", title: "How to Open a UK Bank Account" },
  { slug: "government-basics", image: "/marketing/guide-letter.jpg", title: "National Insurance Guide" },
  { slug: "buses-and-trains", image: "/marketing/guide-bus.jpg", title: "Public Transport Explained" },
  { slug: "driving-in-the-uk", image: "/marketing/guide-drive.jpg", title: "Driving in the UK" },
  { slug: "tax-code", image: "/marketing/guide-tax.jpg", title: "Tax Guidance" },
  { slug: "renting-a-home", image: "/marketing/guide-home.jpg", title: "Accommodation Guide" },
];

const partners = [
  [Car, "Drivers"],
  [Briefcase, "Recruitment Agencies"],
  [Building2, "Estate Agents"],
  [UserRound, "Personal Assistants"],
  [Car, "Driving Instructors"],
  [Users, "Translators"],
  [Scale, "Law Firms"],
  [Landmark, "Accountants"],
  [Home, "Moving Companies"],
  [Sparkles, "Cleaning Services"],
] as const;

export function HomePage({ guides }: { guides: Guide[] }) {
  const [hidePartners, setHidePartners] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [story, setStory] = useState(0);

  useEffect(() => {
    void currentAccount().then((account) => {
      setHidePartners(account?.accountType === "individual");
      setSignedIn(Boolean(account));
    });
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setStory((value) => (value + 1) % stories.length), 6000);
    return () => window.clearInterval(timer);
  }, []);

  const current = stories[story];

  return (
    <div className="bg-background">
      <section className="relative overflow-hidden px-5 pt-8 pb-16 md:px-8 md:pt-14 md:pb-24">
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-lavender blur-3xl" aria-hidden="true" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div className="rise-in">
            <h1 className="max-w-xl text-4xl font-extrabold tracking-[-0.045em] text-balance sm:text-6xl">Everything you need to settle into life in the UK — all in one place.</h1>
            <p className="mt-6 max-w-lg text-lg leading-8 text-muted">From airport pickup and accommodation to job support, banking guidance, and everyday life, SettlingIN helps newcomers settle with confidence.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/download#ios" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Download SettlingIN iOS <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              <Link href="/download#android" className="inline-flex min-h-12 items-center rounded-full border border-border bg-surface px-6 text-sm font-semibold">Download SettlingIN Android</Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-4 text-sm font-semibold">
              {["Trusted Partners", "Safe & Secure", "UK Focused"].map((item) => (
                <li key={item} className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" aria-hidden="true" />{item}</li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div className="float-soft absolute -top-6 -left-6 h-28 w-28 rounded-full bg-primary/15" aria-hidden="true" />
            <div className="absolute -right-4 bottom-8 h-20 w-20 rounded-3xl bg-lavender" aria-hidden="true" />
            <div className="relative aspect-[4/3] overflow-hidden rounded-[2.5rem] shadow-[0_30px_80px_-40px_rgba(16,35,58,0.55)]">
              <Image src="/marketing/hero-arrivals.jpg" alt="A newcomer arriving at a UK airport with luggage" fill priority className="object-cover" sizes="(min-width: 1024px) 560px, 100vw" />
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 pb-8 md:px-8" aria-label="Why people trust SettlingIN">
        <ul className="mx-auto grid max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trust.map((item) => (
            <li key={item.title} className="rounded-[1.5rem] border border-border bg-surface p-6 shadow-[0_16px_40px_-32px_rgba(16,35,58,0.45)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(16,35,58,0.4)]">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lavender text-primary"><item.icon className="h-5 w-5" aria-hidden="true" /></span>
              <h2 className="mt-5 text-lg font-bold">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="how" className="px-5 py-16 md:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-center text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">How SettlingIN Helps You</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {help.map((item) => {
              const card = (
                <>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-lavender text-primary"><item.icon className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{item.title}</span>
                    <span className="mt-1 block text-sm leading-6 text-muted">{item.body}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                </>
              );
              const cardClass = "flex h-full items-center gap-4 rounded-[1.5rem] border border-border bg-surface p-5 shadow-[0_16px_40px_-34px_rgba(16,35,58,0.5)]";
              return (
                <li key={item.title}>
                  {signedIn ? (
                    <Link href={item.href} className={`${cardClass} transition duration-200 hover:-translate-y-1`}>
                      {card}
                    </Link>
                  ) : (
                    <div className={cardClass}>{card}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="journey" className="bg-card px-5 py-16 md:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Your Journey Starts Here</h2>
              <p className="mt-3 max-w-lg text-sm leading-6 text-muted">Follow these steps to get settled in the UK.</p>
            </div>
            <Link href="/knowledge/first-fortnight" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">View Full Guide</Link>
          </div>
          <ol className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
            {journey.map(([title, href], index) => (
              <li key={title}>
                <Link href={href} className="grid h-full justify-items-center rounded-3xl bg-background px-3 py-5 text-center transition hover:-translate-y-1">
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{index + 1}</span>
                  <span className="mt-3 text-sm font-semibold">{title}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative overflow-hidden px-5 py-16 md:px-8">
        <Skyline />
        <div className="relative mx-auto max-w-7xl">
          <h2 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Why Choose SettlingIN</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              ["Save Time", "Everything you need in one place."],
              ["Stay Safe", "Trusted partners and practical guidance."],
              ["Settle Faster", "Reduce stress and settle with confidence."],
            ].map(([title, body]) => (
              <li key={title} className="rounded-[1.5rem] border border-border bg-surface/90 p-6 backdrop-blur">
                <BadgeCheck className="h-6 w-6 text-primary" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-card px-5 py-16 md:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Learn Everything You Need to Know</h2>
            <Link href="/knowledge" className="shrink-0 text-sm font-semibold text-primary">View All Guides</Link>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {preview.map((item) => {
              const guide = guides.find((entry) => entry.slug === item.slug);
              return (
                <li key={item.slug}>
                  <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-border bg-surface transition duration-200 hover:-translate-y-1">
                    <div className="relative h-44">
                      <Image src={item.image} alt="" fill className="object-cover" sizes="(min-width: 1024px) 360px, 100vw" />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-xs font-semibold tracking-wide text-primary uppercase">{guide ? `${guide.minutes} min read` : "Guide"}</p>
                      <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
                      <p className="mt-2 flex-1 text-sm leading-6 text-muted">{guide?.excerpt}</p>
                      <Link href={`/knowledge/${item.slug}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Read Guide <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="px-5 py-16 md:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-[2rem] bg-lavender p-6 md:grid-cols-2 md:p-10">
          <div>
            <p className="text-sm font-semibold text-primary">Meet SettlingAI</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Your personal relocation assistant.</h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-muted">Ask a practical question. SettlingAI answers from SettlingIN guides and official pages, and stops when a person should take over.</p>
            <Link href="/dashboard/assistant" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Ask SettlingAI</Link>
          </div>
          <ChatPreview />
        </div>
      </section>

      {hidePartners ? null : (
        <section className="bg-card px-5 py-16 md:px-8">
          <div className="mx-auto max-w-7xl text-center">
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Become a SettlingIN Partner</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted">Are you a trusted service provider? Join the network and help newcomers settle in the UK.</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {partners.map(([Icon, title]) => (
                <li key={title} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-4 text-left text-sm font-semibold">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  {title}
                </li>
              ))}
            </ul>
            <Link href="/partner/join" className="mt-8 inline-flex min-h-12 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Join Our Partner Network</Link>
          </div>
        </section>
      )}

      <section className="px-5 py-16 md:px-8" aria-roledescription="carousel" aria-label="Stories">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-extrabold tracking-[-0.04em]">Trusted by Newcomers Across the UK</h2>
          <figure className="mt-8 rounded-[1.75rem] border border-border bg-surface p-8 shadow-[0_20px_50px_-36px_rgba(16,35,58,0.45)]">
            <div className="flex justify-center gap-1 text-primary" aria-label="5 out of 5">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} className="h-4 w-4 fill-current" aria-hidden="true" />)}
            </div>
            <blockquote className="mt-5 text-lg leading-8">“{current.quote}”</blockquote>
            <figcaption className="mt-6">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-lavender text-sm font-bold text-primary">{current.name.slice(0, 1)}</span>
              <span className="mt-3 block font-semibold">{current.name}</span>
              <span className="mt-1 block text-sm text-muted">{current.role} · {current.city}, United Kingdom</span>
            </figcaption>
          </figure>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-border" aria-label="Previous story" onClick={() => setStory((value) => (value - 1 + stories.length) % stories.length)}>‹</button>
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full border border-border" aria-label="Next story" onClick={() => setStory((value) => (value + 1) % stories.length)}>›</button>
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 md:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-[2rem] bg-primary px-6 py-10 text-primary-foreground md:flex-row md:items-center md:px-12">
          <div>
            <h2 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Ready to Start Your Journey?</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-primary-foreground/85">Join thousands of newcomers making their move to the UK easier with SettlingIN.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/create-account" className="inline-flex min-h-12 items-center rounded-full bg-surface px-5 text-sm font-semibold text-foreground">Create Free Account</Link>
            <Link href="/services" className="inline-flex min-h-12 items-center rounded-full border border-white/40 px-5 text-sm font-semibold">Explore Services</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function ChatPreview() {
  const reply = "I can explain the documents a new account usually asks for, and the order people follow. I will not pick a bank for you.";
  const [text, setText] = useState(reply);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setText("");
    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setText(reply.slice(0, index));
      if (index >= reply.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="rounded-[1.5rem] bg-surface p-4 shadow-[0_20px_50px_-36px_rgba(16,35,58,0.5)]" aria-hidden="true">
      <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground">How do I open a UK bank account?</p>
      <p className="mt-3 max-w-[90%] rounded-2xl rounded-bl-md bg-card px-4 py-3 text-sm leading-6">{text}<span className="ml-0.5 inline-block h-4 w-0.5 bg-primary align-middle" /></p>
    </div>
  );
}

function Skyline() {
  return (
    <svg className="pointer-events-none absolute right-0 bottom-0 h-40 w-full text-primary/10" viewBox="0 0 800 160" aria-hidden="true">
      <path fill="currentColor" d="M40 160V90h30v70H40zm50 0V60h18v20h16V40h18v100h-52zm80 0V70h40v90h-40zm60 0V50h14v28h22V30h16v130h-52zm70 0V80h46v80h-46zm70 0V40h12v24h20V55h12v105h-44zm80 0V75h36v85h-36zm60 0V58h16v22h20V48h16v112h-52z" />
    </svg>
  );
}
