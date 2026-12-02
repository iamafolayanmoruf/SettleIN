"use client";

import { Bot, Briefcase, CalendarDays, Car, ClipboardList, Home, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { VerifyBanner } from "@/components/dashboard/verify-banner";
import type { AccountProfile } from "@/lib/auth/types";
import { assistantPrompts, greeting, individualTasks, loadChecklist, percent, saveChecklist, syncBookings, todayLabel, type ChecklistItem, type DashBooking } from "@/lib/dashboard/model";
import { currentAccount } from "@/lib/auth/client";

const actions = [
  { href: "/airport-pickup", title: "Airport Pickup", body: "A named driver at the terminal.", icon: Car },
  { href: "/accommodation", title: "Find Accommodation", body: "A first stay, then a longer home.", icon: Home },
  { href: "/recruitment", title: "Find agencies", body: "Recruiters near you. We do not employ you.", icon: Briefcase },
  { href: "/dashboard/assistant", title: "Ask SettlingAI", body: "Plain answers for the first month.", icon: Bot },
  { href: "/dashboard/checklist", title: "Settlement Checklist", body: "The steps, in an order that holds.", icon: ClipboardList },
  { href: "/services", title: "Book a Service", body: "Partners for the parts you want done.", icon: CalendarDays },
];

export function IndividualHome({ account }: { account: AccountProfile }) {
  const reduce = useReducedMotion();
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  const [bookings, setBookings] = useState<DashBooking[]>([]);
  const [profile, setProfile] = useState(account);
  const [prompt, setPrompt] = useState<string | null>(null);

  useEffect(() => {
    const done = [profile.emailVerified ? "email" : "", profile.phone ? "profile" : ""].filter(Boolean);
    setTasks(loadChecklist(profile.email, individualTasks, done));
    void syncBookings(profile.email).then(setBookings);
  }, [profile]);

  useEffect(() => {
    if (tasks.length === 0) return;
    saveChecklist(profile.email, tasks);
  }, [profile.email, tasks]);

  const progress = percent(tasks);
  const answer = assistantPrompts.find((item) => item.id === prompt);

  return (
    <div className="grid gap-8">
      {profile.emailVerified ? null : (
        <VerifyBanner
          email={profile.email}
          onUpdated={async () => {
            const next = await currentAccount();
            if (next) setProfile(next);
          }}
        />
      )}
      <header>
        <p className="text-sm font-semibold text-primary">{greeting()}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.045em] md:text-5xl">Welcome back, {profile.firstName || "there"}</h1>
        <p className="mt-2 text-muted">{todayLabel()}</p>
      </header>

      <section className="rounded-[1.75rem] bg-primary p-6 text-primary-foreground shadow-[0_24px_60px_-36px_rgba(11,99,243,0.8)] sm:p-8">
        <p className="text-sm font-medium text-primary-foreground/80">Your UK Settlement Journey</p>
        <p className="mt-3 text-5xl font-semibold tracking-tight">{progress}% complete</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-4 max-w-xl text-sm leading-6 text-primary-foreground/90">Complete your profile and bookings to unlock your personalised relocation plan.</p>
        <Link href="/dashboard/profile" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-5 text-sm font-semibold text-primary">
          Complete Profile
        </Link>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Quick actions</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {actions.map((action, index) => (
            <motion.li key={action.title} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : index * 0.04 }}>
              <Link href={action.href} className="flex h-full flex-col rounded-[1.35rem] border border-border bg-surface p-5 shadow-[0_16px_40px_-32px_rgba(16,35,58,0.7)] transition duration-200 hover:-translate-y-1">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-lavender text-primary">
                  <action.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="mt-4 font-semibold">{action.title}</span>
                <span className="mt-1 text-sm leading-6 text-muted">{action.body}</span>
              </Link>
            </motion.li>
          ))}
        </ul>
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">My bookings</h2>
          <Link href="/dashboard/bookings" className="text-sm font-semibold text-primary">
            View all
          </Link>
        </div>
        <BookingTable bookings={bookings.slice(0, 3)} />
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Settlement checklist</h2>
            <p className="mt-1 text-sm text-muted">{progress}% complete</p>
          </div>
          <Link href="/dashboard/checklist" className="text-sm font-semibold text-primary">
            Open checklist
          </Link>
        </div>
        <ul className="mt-4 grid gap-1">
          {tasks.slice(0, 4).map((task) => (
            <li key={task.id}>
              <CheckRow task={task} onToggle={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))} />
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Recommended for {profile.firstName || "you"}</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            ["/airport-pickup", "Airport Pickup", "Book the ride before you fly."],
            ["/services#moving", "Student accommodation", "A bed that matches your first city."],
            ["/services#working", "Career support", "A UK CV and roles you are allowed to do."],
            ["/blog/open-a-uk-bank-account", "Banking guide", "What to take to a starter account."],
          ].map(([href, title, body]) => (
            <li key={title}>
              <Link href={href} className="block h-full rounded-[1.35rem] border border-border bg-surface p-5 transition hover:-translate-y-1">
                <p className="font-semibold">{title}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Notifications</h2>
        <ul className="mt-4 grid gap-3">
          {["Complete your profile to unlock more recommendations.", "New accommodation matches appear once your city is saved.", "Your airport pickup updates will show here after you book."].map((item) => (
            <li key={item} className="rounded-2xl bg-card px-4 py-3 text-sm leading-6">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-[1.75rem] bg-lavender p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          SettlingAI
        </div>
        <p className="mt-3 text-2xl font-semibold tracking-tight">Ask a first-month question.</p>
        {answer ? <p className="mt-4 rounded-2xl bg-surface p-4 text-sm leading-6">{answer.answer}</p> : null}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {assistantPrompts.map((item) => (
            <button key={item.id} type="button" onClick={() => setPrompt(item.id)} className="rounded-2xl bg-surface px-4 py-3 text-left text-sm font-semibold transition hover:-translate-y-0.5">
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <AppCard audience="The app keeps notifications, bookings, and SettlingAI with you after you land." />
    </div>
  );
}

export function BookingTable({ bookings, actions }: { bookings: DashBooking[]; actions?: (booking: DashBooking) => ReactNode }) {
  if (bookings.length === 0) {
    return (
      <div className="mt-6 rounded-[1.35rem] bg-card px-5 py-8 text-center">
        <EmptyMark />
        <p className="mt-3 font-semibold">No bookings yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">Book an airport pickup and it will appear here after payment.</p>
        <Link href="/airport-pickup" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Book airport pickup
        </Link>
      </div>
    );
  }
  return (
    <ul className="mt-4 grid gap-3">
      {bookings.map((booking) => (
        <li key={booking.id} className="rounded-2xl border border-border bg-background p-4 text-sm">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-semibold">{booking.reference || booking.service}</p>
            <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold">{booking.status}</span>
          </div>
          <p className="mt-2 text-muted">{booking.airport || booking.service}{booking.destination ? ` to ${booking.destination}` : ""}</p>
          <p className="mt-1">{booking.vehicle || "Service"} · {booking.date}</p>
          <p className="mt-1 font-medium">{booking.paymentStatus || "Paid"} · {booking.amount}</p>
          {actions ? <div className="mt-3 flex flex-wrap gap-3">{actions(booking)}</div> : null}
        </li>
      ))}
    </ul>
  );
}

export function CheckRow({ task, onToggle }: { task: ChecklistItem; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={task.done} onClick={onToggle} className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left hover:bg-card">
      <span className={`grid h-6 w-6 place-items-center rounded-md border ${task.done ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background"}`}>{task.done ? "✓" : ""}</span>
      <span className={task.done ? "text-muted line-through" : ""}>{task.label}</span>
    </button>
  );
}

export function EmptyMark() {
  return (
    <svg viewBox="0 0 160 72" className="mx-auto h-16 w-40" aria-hidden="true">
      <rect x="18" y="14" width="124" height="46" rx="16" className="fill-background" />
      <path d="M40 32h48M40 44h32" className="stroke-border" strokeWidth="4" strokeLinecap="round" />
      <circle cx="118" cy="38" r="8" className="fill-lavender" />
    </svg>
  );
}

export function AppCard({ audience }: { audience: string }) {
  return (
    <section className="rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
      <h2 className="max-w-lg text-3xl font-semibold tracking-[-0.04em]">Continue your journey with the SettlingIN app.</h2>
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{audience} Real-time notifications, booking management, AI assistance, and partner messages live in the app.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <span className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Download for iPhone</span>
        <span className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">Download for Android</span>
      </div>
    </section>
  );
}
