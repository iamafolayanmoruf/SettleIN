"use client";

import { BadgeCheck, CalendarCheck, Car, Check, ClipboardList, Handshake, Minus, Sparkles, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { partnerRoles } from "@/content/site";
import { PartnerForm } from "./forms";

const features = [
  {
    title: "Bookings",
    body: "People arrive with a flight, a city and a date already written down. You see the job before you accept it.",
    icon: Car,
  },
  {
    title: "Operations",
    body: "The address, the time and the price sit in one place. No group chat, and no price agreed after the journey.",
    icon: Sparkles,
  },
  {
    title: "Growth",
    body: "Reviews stay on your profile. Repeat bookings come from people who already settled with your help.",
    icon: Users,
  },
];

const stages = [
  {
    title: "Independent partner",
    body: "Drivers, tutors, assistants, cleaners and movers. A short review, then bookings.",
    tone: "bg-primary text-primary-foreground",
  },
  {
    title: "Registered firm",
    body: "Lawyers, accountants, recruiters and agencies. Your regulation and your contract stay with you.",
    tone: "bg-foreground text-background",
  },
];

const steps: { title: string; body: string; icon: LucideIcon }[] = [
  { title: "Apply in a few minutes", body: "Tell us the work you do, the city you cover, and that you are allowed to offer it in the UK.", icon: ClipboardList },
  { title: "We review who may appear", body: "Identity, insurance and, where the work is regulated, the register that covers you.", icon: BadgeCheck },
  { title: "Take bookings in one place", body: "Newcomers request the job. You confirm it. The price was already on the screen.", icon: CalendarCheck },
];

const offers = [
  {
    title: "Airport pickups",
    body: "A named driver at the terminal, with the flight and the address already attached.",
    detail: "Meet people who shared a landing time before they flew.",
  },
  {
    title: "Professional services",
    body: "Recruiters, lawyers and accountants for questions a checklist cannot answer.",
    detail: "The advice stays with the regulated firm. SettlingIN makes the introduction.",
  },
  {
    title: "Local help",
    body: "Viewings, lessons, cleaning and short moves in the first weeks.",
    detail: "Booked by the hour, with the city and the budget already known.",
  },
];

const tiles = [
  { title: "A clear schedule", body: "Jobs show the time, the place and who is waiting." },
  { title: "Reviews that stay", body: "People rate the job after it happens, on the same profile." },
  { title: "A price shown first", body: "Newcomers see the rate before they confirm. So do you." },
];

const compare = [
  ["Who you meet", "People who just arrived and already named the job", "Cold enquiries and open group chats"],
  ["Price", "Shown before anyone confirms", "Often agreed after the work starts"],
  ["Reviews", "Attached to the completed job", "Scattered across apps"],
  ["Regulated work", "Firms stay on their own register", "Easy to look unverified"],
  ["Safety", "Reports stay in the same thread", "A number you may not hear from again"],
  ["Inbox", "One request, one confirmation", "Messages across several apps"],
];

export function PartnersPage() {
  const [offer, setOffer] = useState(0);
  const active = offers[offer];

  return (
    <>
      <section className="px-5 pt-16 pb-10 text-center md:pt-24">
        <p className="text-sm font-semibold text-muted">SettlingIN for partners</p>
        <h1 className="mx-auto mt-6 max-w-5xl text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.045em] sm:text-6xl lg:text-7xl">
          The network for people who help newcomers settle
        </h1>
        <p className="mx-auto mt-6 max-w-md text-base leading-7 text-muted">
          Take airport pickups, viewings, lessons and first-week errands from people who already know what they need.
        </p>
        <a href="#apply" className="mt-8 inline-flex rounded-2xl bg-primary px-8 py-4 text-base font-semibold text-primary-foreground">
          Become a partner
        </a>
        <div className="float-slow mx-auto mt-12 max-w-6xl overflow-hidden rounded-[1.75rem] bg-lavender px-6 py-16 md:py-24" aria-hidden="true">
          <PartnerScene />
        </div>
      </section>

      <section className="px-5 py-16 text-center" aria-label="Trust">
        <p className="text-sm text-muted">Trusted across the United Kingdom</p>
        <p className="mt-3 text-4xl font-extrabold tracking-[-0.04em] sm:text-5xl">500+ verified partners</p>
        <p className="mt-3 text-sm text-muted">Reviewed before they appear. Bookings stay in the product.</p>
        <ul className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-x-8 gap-y-3 text-sm font-semibold text-muted">
          {partnerRoles.map((role) => (
            <li key={role.title}>{role.title}</li>
          ))}
        </ul>
      </section>

      <section className="bg-card px-5 py-20 md:px-8">
        <ul className="mx-auto grid max-w-6xl gap-12 text-center md:grid-cols-3">
          {features.map((feature) => (
            <li key={feature.title}>
              <feature.icon className="mx-auto h-10 w-10" aria-hidden="true" />
              <h2 className="mt-6 text-2xl font-bold tracking-tight">{feature.title}</h2>
              <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-muted">{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-5 py-20 md:px-8">
        <h2 className="mx-auto max-w-3xl text-center text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.04em] md:text-5xl">
          A place for every kind of partner
        </h2>
        <ul className="mx-auto mt-10 grid max-w-6xl gap-4 md:grid-cols-2">
          {stages.map((stage) => (
            <li key={stage.title}>
              <div className={`flex h-64 items-end rounded-[1.25rem] p-6 ${stage.tone}`}>
                <Handshake className="h-10 w-10" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-2xl font-bold tracking-tight">{stage.title}</h3>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted">{stage.body}</p>
              <a href="#apply" className="mt-3 inline-flex text-sm font-semibold">
                Get started
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-5 md:px-8">
        <div className="mx-auto max-w-6xl rounded-[1.25rem] bg-lavender px-6 py-14 md:px-12 md:py-16">
          <h2 className="max-w-xl text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.04em] md:text-5xl">
            Get your partnership moving
          </h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title}>
                <step.icon className="h-6 w-6" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold">
                  {index + 1}. {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-5 py-20 md:px-8">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-2">
          <div className="min-h-80 rounded-[1.25rem] bg-card p-8">
            <p className="text-sm font-semibold text-primary">0{offer + 1}</p>
            <h3 className="mt-4 text-3xl font-bold tracking-tight">{active.title}</h3>
            <p className="mt-4 max-w-sm text-base leading-7 text-muted">{active.detail}</p>
          </div>
          <div>
            {offers.map((item, index) => {
              const open = index === offer;
              return (
                <button
                  key={item.title}
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOffer(index)}
                  className="block w-full border-b border-border py-5 text-left"
                >
                  <span className="flex items-center gap-3 text-lg font-bold">
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-border text-sm">{index + 1}</span>
                    {item.title}
                  </span>
                  {open ? <span className="mt-3 block pl-11 text-sm leading-6 text-muted">{item.body}</span> : null}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="px-5 pb-8 md:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-extrabold uppercase tracking-[-0.04em] md:text-4xl">Your partner desk</h2>
          <a href="#apply" className="text-sm font-semibold">
            Apply to join
          </a>
        </div>
        <ul className="mx-auto mt-6 grid max-w-6xl gap-3 md:grid-cols-3">
          {tiles.map((tile) => (
            <li key={tile.title} className="rounded-[1.25rem] bg-card p-6">
              <h3 className="text-2xl font-bold tracking-tight">{tile.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted">{tile.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-5 py-16 md:px-8">
        <div className="mx-auto max-w-6xl rounded-[1.25rem] bg-[#d7f3ea] px-6 py-14 text-foreground md:px-12 dark:bg-[#12352c] dark:text-[#eef4fb]">
          <h2 className="text-center text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.04em] md:text-5xl">
            Switch to a calmer way to find work
          </h2>
          <div className="mx-auto mt-12 grid max-w-3xl grid-cols-[1.1fr_1fr_1fr] gap-x-6 text-sm">
            <p />
            <p className="font-bold">SettlingIN</p>
            <p className="font-bold">Finding clients yourself</p>
            {compare.map(([label, ours, theirs]) => (
              <div key={label} className="contents">
                <p className="border-t border-foreground/10 py-4 font-semibold">{label}</p>
                <p className="flex gap-2 border-t border-foreground/10 py-4">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {ours}
                </p>
                <p className="flex gap-2 border-t border-foreground/10 py-4 text-foreground/70 dark:text-[#eef4fb]/70">
                  <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {theirs}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="apply" className="scroll-mt-24 px-5 py-16 md:px-8">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.04em]">Apply to join</h2>
            <p className="mt-4 max-w-md text-base leading-7 text-muted">
              Tell us the work you do and the city you cover. We review every application before a profile can appear.
            </p>
            <ul className="mt-8 grid gap-3">
              {partnerRoles.map((role) => (
                <li key={role.title} className="rounded-2xl border border-border px-4 py-3">
                  <p className="font-semibold">{role.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{role.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <PartnerForm />
        </div>
      </section>
    </>
  );
}

function PartnerScene() {
  return (
    <svg viewBox="0 0 960 280" className="mx-auto h-auto w-full max-w-3xl">
      <rect x="80" y="70" width="220" height="140" rx="28" className="fill-background" />
      <path d="M110 150h70M110 172h44" className="stroke-primary" strokeWidth="8" strokeLinecap="round" />
      <circle cx="250" cy="120" r="18" className="fill-warning" />
      <rect x="390" y="90" width="180" height="120" rx="24" className="fill-primary" />
      <path d="M420 140h80M420 164h48" className="stroke-primary-foreground" strokeWidth="8" strokeLinecap="round" />
      <rect x="650" y="50" width="28" height="170" rx="8" className="fill-foreground" />
      <rect x="694" y="80" width="28" height="140" rx="8" className="fill-foreground/80" />
      <rect x="738" y="64" width="28" height="156" rx="8" className="fill-primary" />
    </svg>
  );
}
