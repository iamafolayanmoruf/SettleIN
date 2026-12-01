"use client";

import {
  Bell,
  Bot,
  Briefcase,
  Building2,
  Car,
  Check,
  Compass,
  FileText,
  HeartPulse,
  Home,
  Loader2,
  LogOut,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import { ButtonLink } from "@/components/ui/button";
import { currentAccount, signOut } from "@/lib/auth/client";
import { VerifyBanner } from "@/components/dashboard/verify-banner";
import type { AccountProfile } from "@/lib/auth/types";
import { loadDraft } from "@/content/onboarding";
import { cn } from "@/lib/utils";

const taskSeed = [
  { id: "profile", label: "Complete Profile" },
  { id: "arrival", label: "Add Arrival Information" },
  { id: "pickup", label: "Book Airport Pickup" },
  { id: "home", label: "Find Accommodation" },
  { id: "bank", label: "Open Bank Account" },
  { id: "gp", label: "Register with GP" },
  { id: "ni", label: "Apply for National Insurance Number" },
  { id: "transport", label: "Learn Public Transport" },
  { id: "community", label: "Join Community" },
] as const;

const actions = [
  { href: "/services#moving", title: "Book Airport Pickup", icon: Car },
  { href: "/services#moving", title: "Find Accommodation", icon: Home },
  { href: "/services#working", title: "Find Jobs", icon: Briefcase },
  { href: "/services#banking", title: "Banking Guide", icon: Building2 },
  { href: "/services#healthcare", title: "Register with GP", icon: HeartPulse },
  { href: "/blog/ni-number-without-rumours", title: "National Insurance Guide", icon: FileText },
  { href: "#assistant", title: "Ask AI Assistant", icon: Bot },
  { href: "/services#professional", title: "Hire Personal Assistant", icon: UserRound },
  { href: "/services#living", title: "Explore Your City", icon: Compass },
];

const services = [
  { href: "/services#moving", title: "Airport Pickup", body: "A named driver at the terminal, booked before you fly." },
  { href: "/services#moving", title: "Accommodation", body: "A first stay, then a flat that matches your visa length." },
  { href: "/services#working", title: "Job Assistance", body: "Roles that fit your right to work, with a UK-style CV." },
  { href: "/services#living", title: "Driving Lessons", body: "Instructors who already know the rules for newcomers." },
  { href: "/services#community", title: "Community Events", body: "People who remember their own first month." },
  { href: "/services#working", title: "Career Coaching", body: "Interviews and workplace habits, once you can work." },
];

const updates = [
  { href: "/blog/first-14-days", kicker: "Settlement tips", title: "Your first 14 days, in an order that holds", body: "What to do early after you land, and what can wait." },
  { href: "/blog/work-while-studying", kicker: "Student news", title: "Working while you study", body: "Term-time hours, and what the university already handles." },
  { href: "/blog/open-a-uk-bank-account", kicker: "Latest UK immigration updates", title: "What a new address needs before a bank says yes", body: "Documents to carry, and the letters that can come later." },
  { href: "/services#working", kicker: "Job opportunities", title: "Start with the right to work", body: "Search after you know what your visa allows. Skip the paid shortcuts." },
];

const prompts = [
  { id: "bank", label: "How do I open a bank account?", answer: "Take your passport and visa. A tenancy, university letter, or employer letter can stand in while proof of address catches up. Compare starter accounts in the Banking Guide before you visit a branch." },
  { id: "gp", label: "How do I register with a GP?", answer: "Choose a practice near your new postcode and take your passport and visa. If they ask for proof you do not have yet, ask for the form they use for people who have just arrived. Call 111 when it is urgent and not an emergency." },
  { id: "home", label: "Find accommodation", answer: "Book a bed for the first nights before you commit to a lease. Compare the area, the deposit, and who is asking for money before a viewing." },
  { id: "jobs", label: "Find jobs", answer: "Read your visa work conditions first. Then look at roles that match that right to work, and keep your CV in a UK format: results first, no photograph." },
];

function todayLabel() {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/London",
  }).format(new Date());
}

export function DashboardHome() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [account, setAccount] = useState<AccountProfile | null | undefined>(undefined);
  const [tasks, setTasks] = useState<{ id: string; label: string; done: boolean }[]>([]);
  const [notice, setNotice] = useState(false);
  const [settings, setSettings] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    void currentAccount().then((profile) => {
      if (!profile) {
        router.replace("/login?next=/dashboard");
        return;
      }
      setAccount(profile);
      const stored = window.localStorage.getItem(`settlingin.tasks.${profile.email}`);
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as { id: string; label: string; done: boolean }[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setTasks(parsed);
            return;
          }
        } catch {
          /* fall through to a fresh checklist */
        }
      }
      const draft = loadDraft();
      const arrival = Boolean(draft?.countryCode && draft.arrivalDate && (draft.city || draft.cityOther));
      setTasks(taskSeed.map((task) => ({ ...task, done: task.id === "arrival" && arrival })));
    });
  }, [router]);

  useEffect(() => {
    if (!account || tasks.length === 0) return;
    window.localStorage.setItem(`settlingin.tasks.${account.email}`, JSON.stringify(tasks));
  }, [account, tasks]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setNotice(false);
      setSettings(false);
      setProfileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const progress = useMemo(() => {
    if (tasks.length === 0) return 0;
    return Math.round((tasks.filter((task) => task.done).length / tasks.length) * 100);
  }, [tasks]);

  if (!account) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" aria-label="Loading your dashboard" />
      </div>
    );
  }

  const name = account.firstName || "there";
  const initials = `${account.firstName.charAt(0)}${account.lastName.charAt(0)}`.toUpperCase() || "S";
  const answer = prompts.find((item) => item.id === prompt);

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-5 md:px-8">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <p className="hidden text-sm text-muted sm:block">{todayLabel()}</p>
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={notice}
                onClick={() => {
                  setNotice((current) => !current);
                  setSettings(false);
                }}
                className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notice ? (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border bg-surface p-4 text-left shadow-[0_20px_50px_-28px_rgba(16,35,58,0.45)]">
                  <p className="font-semibold">Notifications</p>
                  <p className="mt-2 text-sm leading-6 text-muted">You are all caught up. We will tell you when a reminder needs you.</p>
                </div>
              ) : null}
            </div>
            <div className="relative">
              <button
                type="button"
                aria-label="Settings"
                aria-expanded={settings}
                onClick={() => {
                  setSettings((current) => !current);
                  setNotice(false);
                }}
                className="grid h-11 w-11 place-items-center rounded-full border border-border bg-surface"
              >
                <Settings className="h-4 w-4" />
              </button>
              {settings ? (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-border bg-surface p-3 text-left shadow-[0_20px_50px_-28px_rgba(16,35,58,0.45)]">
                  <p className="px-2 text-sm font-semibold">{account.email}</p>
                  <div className="mt-2 flex items-center justify-between px-2">
                    <span className="text-sm">Appearance</span>
                    <ThemeToggle />
                  </div>
                  <button
                    type="button"
                    className="mt-2 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-sm font-semibold hover:bg-card"
                    onClick={() => {
                      void signOut().then(() => router.replace("/login"));
                    }}
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              ) : null}
            </div>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">
              {initials}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-8 md:px-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(18rem,0.9fr)]">
        {account.emailVerified ? null : (
          <div className="lg:col-span-2">
            <VerifyBanner
              email={account.email}
              onUpdated={async () => {
                const next = await currentAccount();
                if (next) setAccount(next);
              }}
            />
          </div>
        )}
        <div className="grid gap-6">
          <section>
            <h1 className="text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">Welcome back, {name}!</h1>
            <p className="mt-2 text-muted">Let&apos;s help you settle comfortably in the UK.</p>
          </section>

          <section className="rounded-[1.75rem] bg-primary p-6 text-primary-foreground shadow-[0_24px_60px_-36px_rgba(11,99,243,0.8)] sm:p-8">
            <p className="text-sm font-medium text-primary-foreground/80">Your UK Settlement Journey</p>
            <p className="mt-3 text-5xl font-semibold tracking-tight">{progress}%</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-4 max-w-xl text-sm leading-6 text-primary-foreground/90">
              {progress === 0
                ? "Complete your profile to receive your personalized settlement plan."
                : "You are on your way. Finish the next open step when you are ready."}
            </p>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="mt-6 inline-flex min-h-12 items-center rounded-full bg-white px-5 text-sm font-semibold text-primary"
            >
              Complete Profile
            </button>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Quick actions</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {actions.map((action, index) => (
                <motion.li
                  key={action.title}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduce ? 0 : index * 0.04 }}
                >
                  <Link
                    href={action.href}
                    className="group flex min-h-28 flex-col justify-between rounded-[1.35rem] border border-border bg-surface p-4 shadow-[0_16px_40px_-32px_rgba(16,35,58,0.7)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_22px_44px_-28px_rgba(16,35,58,0.45)]"
                  >
                    <span className="grid h-10 w-10 place-items-center rounded-2xl bg-lavender text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                      <action.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="mt-4 font-semibold">{action.title}</span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          </section>

          <section className="rounded-[1.75rem] border border-border bg-surface p-6">
            <h2 className="text-xl font-semibold">My checklist</h2>
            <ul className="mt-4 grid gap-2">
              {tasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    aria-pressed={task.done}
                    onClick={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))}
                    className="flex w-full items-center gap-3 rounded-2xl px-2 py-3 text-left hover:bg-card"
                  >
                    <span className={cn("grid h-6 w-6 place-items-center rounded-md border", task.done ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background")}>
                      {task.done ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span className={cn(task.done && "text-muted line-through")}>{task.label}</span>
                    <span className="ml-auto text-xs font-semibold tracking-wide text-muted uppercase">{task.done ? "Done" : "To do"}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Recommended services</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {services.map((service) => (
                <li key={service.title}>
                  <Link href={service.href} className="block h-full rounded-[1.35rem] border border-border bg-surface p-5 transition hover:-translate-y-1">
                    <p className="font-semibold">{service.title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted">{service.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold">Recent updates</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {updates.map((update) => (
                <li key={update.title}>
                  <Link href={update.href} className="block h-full rounded-[1.35rem] border border-border bg-surface p-5 transition hover:-translate-y-1">
                    <p className="text-xs font-semibold tracking-wide text-primary uppercase">{update.kicker}</p>
                    <p className="mt-2 font-semibold">{update.title}</p>
                    <p className="mt-2 text-sm leading-6 text-muted">{update.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="grid content-start gap-6 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-[1.75rem] border border-border bg-surface p-6">
            <p className="text-sm font-semibold text-muted">Profile completion</p>
            <p className="mt-2 text-4xl font-semibold tracking-tight">{progress}%</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-card">
              <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
            <button type="button" onClick={() => setProfileOpen(true)} className="mt-5 text-sm font-semibold text-primary">
              Complete Profile
            </button>
          </section>

          <section id="assistant" className="scroll-mt-24 rounded-[1.75rem] bg-lavender p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              AI assistant
            </div>
            <p className="mt-4 text-2xl font-semibold tracking-tight">Hi {name}</p>
            <p className="mt-1 text-muted">How can I help you today?</p>
            {answer ? <p className="mt-4 rounded-2xl bg-surface p-4 text-sm leading-6">{answer.answer}</p> : null}
            <div className="mt-4 grid gap-2">
              {prompts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPrompt(item.id)}
                  className={cn("rounded-2xl bg-surface px-4 py-3 text-left text-sm font-semibold transition hover:-translate-y-0.5", prompt === item.id && "ring-2 ring-primary")}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-[1.75rem] border border-dashed border-border bg-surface p-6">
            <h2 className="text-lg font-semibold">Upcoming tasks</h2>
            <EmptyReminder />
            <p className="mt-3 text-sm leading-6 text-muted">No upcoming reminders yet.</p>
            <p className="mt-1 text-sm leading-6 text-muted">Complete your profile to receive personalized reminders.</p>
          </section>
        </aside>
      </div>

      {profileOpen ? (
        <div className="fixed inset-0 z-40 grid place-items-end bg-[#10233a]/40 p-4 sm:place-items-center" role="presentation" onClick={() => setProfileOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="profile-title" className="w-full max-w-md rounded-[1.75rem] bg-surface p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h2 id="profile-title" className="text-2xl font-semibold">Complete your profile</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Your account is ready. Add arrival details so the plan can become personal.</p>
            <dl className="mt-5 grid gap-3 text-sm">
              <Row label="Name" value={`${account.firstName} ${account.otherName} ${account.lastName}`.replace(/\s+/g, " ").trim()} />
              <Row label="Email" value={account.email} />
              <Row label="Phone" value={account.phone || "Add a phone number"} />
            </dl>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/get-started" className="flex-1">
                Add arrival details
              </ButtonLink>
              <button type="button" className="min-h-12 rounded-full px-5 text-sm font-semibold" onClick={() => setProfileOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-card px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function EmptyReminder() {
  return (
    <svg viewBox="0 0 240 90" className="mt-4 h-20 w-full" aria-hidden="true">
      <rect x="16" y="18" width="208" height="56" rx="16" className="fill-card" />
      <circle cx="48" cy="46" r="10" className="fill-lavender" />
      <path d="M72 40h90M72 52h60" className="stroke-border" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
