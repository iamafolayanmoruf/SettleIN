"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/marketing/theme";
import type { AccountProfile } from "@/lib/auth/types";
import { assistantPrompts, individualTasks, loadBookings, loadChecklist, percent, saveChecklist, verificationSteps, type ChecklistItem } from "@/lib/dashboard/model";
import { AppCard, BookingTable, CheckRow, EmptyMark } from "./individual-home";

export function BookingsView({ account }: { account: AccountProfile }) {
  const [bookings, setBookings] = useState(loadBookings(account.email));
  useEffect(() => setBookings(loadBookings(account.email)), [account.email]);
  return (
    <PageTitle title="My bookings" lead="Services you have asked SettlingIN to arrange.">
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <BookingTable bookings={bookings} />
      </div>
    </PageTitle>
  );
}

export function ChecklistView({ account }: { account: AccountProfile }) {
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  useEffect(() => {
    const done = [account.emailVerified ? "email" : "", account.phone ? "profile" : ""].filter(Boolean);
    setTasks(loadChecklist(account.email, individualTasks, done));
  }, [account]);
  useEffect(() => {
    if (tasks.length) saveChecklist(account.email, tasks);
  }, [account.email, tasks]);
  return (
    <PageTitle title="Settlement checklist" lead={`${percent(tasks)}% complete. Tick a step when it is done.`}>
      <ul className="rounded-[1.75rem] border border-border bg-surface p-3">
        {tasks.map((task) => (
          <li key={task.id}>
            <CheckRow task={task} onToggle={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))} />
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function ServicesView() {
  const items = [
    ["/airport-pickup", "Airport Pickup", "A named driver when you land."],
    ["/services#moving", "Student accommodation", "A first address in your city."],
    ["/services#working", "Career support", "Roles and a UK-style CV."],
    ["/blog/open-a-uk-bank-account", "Banking guide", "What a new account usually asks for."],
    ["/services#healthcare", "Healthcare guide", "How to register with a GP."],
  ];
  return (
    <PageTitle title="Services" lead="A short list based on a new arrival. Your city will narrow it later.">
      <ul className="grid gap-3">
        {items.map(([href, title, body]) => (
          <li key={title}>
            <Link href={href} className="block rounded-[1.35rem] border border-border bg-surface p-5 transition hover:-translate-y-1">
              <p className="font-semibold">{title}</p>
              <p className="mt-1 text-sm text-muted">{body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function AssistantView() {
  const [prompt, setPrompt] = useState<string | null>(null);
  const answer = assistantPrompts.find((item) => item.id === prompt);
  return (
    <PageTitle title="SettlingAI" lead="Short answers for the questions that come up in the first month.">
      {answer ? <p className="rounded-[1.35rem] bg-lavender p-5 text-sm leading-6">{answer.answer}</p> : null}
      <div className="grid gap-2">
        {assistantPrompts.map((item) => (
          <button key={item.id} type="button" onClick={() => setPrompt(item.id)} className="rounded-2xl border border-border bg-surface px-4 py-3 text-left text-sm font-semibold">
            {item.label}
          </button>
        ))}
      </div>
    </PageTitle>
  );
}

export function NotificationsView({ account }: { account: AccountProfile }) {
  const items = account.accountType === "partner"
    ? ["New booking alerts appear when you are online.", "Payment received will show after a completed job.", "Verification approved will show when a check is finished.", "Customer reviews will collect here."]
    : ["Complete your profile to unlock more recommendations.", "New accommodation matches appear once your city is saved.", "Airport pickup updates show here after you book."];
  return (
    <PageTitle title="Notifications" lead="What needs you, and what can wait.">
      <ul className="grid gap-3">
        {items.map((item) => (
          <li key={item} className="rounded-[1.35rem] border border-border bg-surface px-5 py-4 text-sm leading-6">
            {item}
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function ProfileView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Profile" lead={account.accountType === "partner" ? account.partnerRole || "Partner" : "Individual account"}>
      <dl className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
        <Row label="Name" value={`${account.firstName} ${account.lastName}`.trim()} />
        <Row label="Email" value={account.email} />
        <Row label="Phone" value={account.phone || "Not added"} />
        <Row label="Email status" value={account.emailVerified ? "Verified" : "Not verified yet"} />
      </dl>
    </PageTitle>
  );
}

export function SettingsView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Settings" lead="Appearance and the account you are signed in with.">
      <div className="flex items-center justify-between rounded-[1.35rem] border border-border bg-surface px-5 py-4">
        <span className="font-semibold">Appearance</span>
        <ThemeToggle />
      </div>
      <p className="text-sm text-muted">{account.email}</p>
    </PageTitle>
  );
}

export function RequestsView({ account }: { account: AccountProfile }) {
  return (
    <PageTitle title="Booking requests" lead="Accept or decline a job. Only online partners receive new ones.">
      <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
        <EmptyMark />
        <p className="mt-3 font-semibold">No requests waiting</p>
        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">When a newcomer books your service, their name, the date, and the location will show here with Accept, Decline, and View details.</p>
        <p className="mt-3 text-sm text-muted">{account.partnerRole || "Partner"}</p>
      </div>
    </PageTitle>
  );
}

export function EarningsView() {
  return (
    <PageTitle title="Earnings" lead="A clear view of what has been paid, and what is still on the way.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {["Today's earnings", "This week", "This month", "Available balance"].map((label) => (
          <li key={label} className="rounded-[1.35rem] border border-border bg-surface p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-3xl font-semibold">£0.00</p>
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function CalendarView() {
  return (
    <PageTitle title="Calendar" lead="Upcoming jobs, in the order they happen.">
      <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
        <EmptyMark />
        <p className="mt-3 font-semibold">No upcoming jobs</p>
        <p className="mt-1 text-sm text-muted">Accepted bookings will line up here by date.</p>
      </div>
    </PageTitle>
  );
}

export function ReviewsView() {
  return (
    <PageTitle title="Reviews" lead="What customers said after the job.">
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-4xl font-semibold">—</p>
        <p className="mt-2 text-sm text-muted">Average rating · 0 reviews</p>
        <div className="mt-6 text-center">
          <EmptyMark />
          <p className="mt-3 text-sm text-muted">Reviews appear after a completed booking.</p>
        </div>
      </div>
    </PageTitle>
  );
}

export function VerificationView({ account }: { account: AccountProfile }) {
  const [ready, setReady] = useState(false);
  const [steps, setSteps] = useState(verificationSteps.map((step) => ({ ...step, done: false })));
  useEffect(() => {
    const saved = window.localStorage.getItem(`settlingin.verify.${account.email}`);
    if (saved) {
      try {
        const ids = JSON.parse(saved) as string[];
        if (Array.isArray(ids)) setSteps(verificationSteps.map((step) => ({ ...step, done: ids.includes(step.id) })));
      } catch {
        /* ignore */
      }
    }
    setReady(true);
  }, [account.email]);
  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(`settlingin.verify.${account.email}`, JSON.stringify(steps.filter((step) => step.done).map((step) => step.id)));
  }, [account.email, ready, steps]);
  return (
    <PageTitle title="Verification" lead={`${percent(steps)}% of the checks you can mark yourself. SettlingIN still reviews them.`}>
      <ul className="rounded-[1.75rem] border border-border bg-surface p-3">
        {steps.map((step) => (
          <li key={step.id}>
            <CheckRow task={step} onToggle={() => setSteps((current) => current.map((item) => (item.id === step.id ? { ...item, done: !item.done } : item)))} />
          </li>
        ))}
      </ul>
    </PageTitle>
  );
}

export function PayoutsView() {
  return (
    <PageTitle title="Payouts" lead="Balance, withdrawals, and where the money is sent.">
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm text-muted">Available balance</p>
        <p className="mt-2 text-4xl font-semibold">£0.00</p>
        <button type="button" disabled className="mt-4 min-h-11 rounded-full bg-card px-5 text-sm font-semibold opacity-60">
          Withdraw
        </button>
        <h2 className="mt-8 font-semibold">Transaction history</h2>
        <p className="mt-2 text-sm text-muted">No payouts yet.</p>
        <h2 className="mt-6 font-semibold">Bank details</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Add the account that should receive payouts. Nothing is stored until you save it in the app.</p>
      </div>
      <AppCard audience="Withdrawal alerts and job navigation are clearer in the app." />
    </PageTitle>
  );
}

function PageTitle({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-4xl font-semibold tracking-[-0.045em]">{title}</h1>
        <p className="mt-2 max-w-xl text-muted">{lead}</p>
      </header>
      {children}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 rounded-2xl bg-card px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
