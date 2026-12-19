"use client";

import { Check, Mail, Search } from "lucide-react";
import Link from "next/link";

const stages = [
  { label: "Account", state: "done" },
  { label: "Verification", state: "done" },
  { label: "We review", state: "current" },
  { label: "Start working", state: "next" },
] as const;

const nextSteps = [
  {
    icon: Search,
    title: "Our team reviews your documents",
    body: "Every application is looked at. There is nothing more you need to do right now.",
  },
  {
    icon: Mail,
    title: "You get a message when there is a decision",
    body: "If the Support Team needs another document, we will tell you. Check your email and notifications so you don't miss it.",
  },
  {
    icon: Check,
    title: "Start working on SettlingIN",
    body: "Approved partners can open the dashboard and receive customer requests.",
  },
];

export function ApplicationSubmitted({ reviewNote, onView }: { reviewNote?: string; onView?: () => void }) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-8 px-4 py-10 md:py-14">
      <ol className="grid grid-cols-4 items-start gap-2">
        {stages.map((stage, index) => (
          <li key={stage.label} className="relative grid justify-items-center gap-2 text-center">
            {index < stages.length - 1 ? <span className={`absolute top-4 left-[calc(50%+1.1rem)] h-0.5 w-[calc(100%-1.2rem)] ${stage.state === "done" ? "bg-emerald-600" : "bg-border"}`} /> : null}
            <span className={`relative z-10 grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${stage.state === "done" ? "bg-emerald-600 text-white" : stage.state === "current" ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-muted"}`}>
              {stage.state === "done" ? "✓" : index + 1}
            </span>
            <span className={`text-xs font-semibold sm:text-sm ${stage.state === "next" ? "text-muted" : stage.state === "current" ? "text-primary" : "text-emerald-700"}`}>{stage.label}</span>
          </li>
        ))}
      </ol>
      <section className="rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Application submitted!</h1>
        <p className="mt-2 text-muted">Nice work. Here is what happens next.</p>
        {reviewNote ? <p className="mt-4 rounded-2xl bg-card px-4 py-3 text-sm leading-6">{reviewNote}</p> : null}
        <ol className="mt-8 grid gap-0">
          {nextSteps.map((item, index) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="grid grid-cols-[2.5rem_1fr] gap-4">
                <div className="grid justify-items-center">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {index < nextSteps.length - 1 ? <span className="my-1 w-px flex-1 bg-border" /> : null}
                </div>
                <div className={index < nextSteps.length - 1 ? "pb-7" : ""}>
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{item.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="flex flex-wrap gap-3">
        {onView ? <button type="button" onClick={onView} className="min-h-12 rounded-full bg-card px-5 text-sm font-semibold">View submitted documents</button> : null}
        <Link href="/help" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Contact Support</Link>
      </div>
    </div>
  );
}
