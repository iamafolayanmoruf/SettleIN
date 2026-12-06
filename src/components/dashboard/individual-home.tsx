"use client";

import { Bot, Briefcase, Car, FileText, GraduationCap, Home, Plane, Shield, Sparkles, Users, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { VerifyBanner } from "@/components/dashboard/verify-banner";
import type { AccountProfile } from "@/lib/auth/types";
import { individualTasks, loadChecklist, saveChecklist, syncBookings, type ChecklistItem, type DashBooking } from "@/lib/dashboard/model";
import { starterPrompts } from "@/lib/assistant/types";
import { currentAccount } from "@/lib/auth/client";
import { loadAccountNotices, type AccountNotice } from "@/lib/partner/notices";
import { continueHref, requestKindLabel, type ServiceRequest } from "@/lib/requests/shared";

const quickActions = [
  { href: "/accommodation", title: "Find Accommodation", icon: Home, tint: "bg-sky-50 text-sky-600" },
  { href: "/recruitment", title: "Find Jobs", icon: Briefcase, tint: "bg-violet-50 text-violet-600" },
  { href: "/airport-pickup", title: "Airport Pickup", icon: Plane, tint: "bg-blue-50 text-blue-600" },
  { href: "/dashboard/assistant", title: "Ask SettlingAI", icon: Bot, tint: "bg-indigo-50 text-indigo-600" },
  { href: "/recruitment", title: "CV Assistance", icon: FileText, tint: "bg-amber-50 text-amber-600" },
  { href: "/assistance", title: "Personal Assistant", icon: Users, tint: "bg-emerald-50 text-emerald-600" },
  { href: "/driving-lessons", title: "Driving Licence Guide", icon: Car, tint: "bg-lime-50 text-lime-700" },
  { href: "/knowledge", title: "Knowledge Centre", icon: GraduationCap, tint: "bg-teal-50 text-teal-600" },
  { href: "/blog", title: "Join Community", icon: Users, tint: "bg-fuchsia-50 text-fuchsia-600" },
  { href: "/dashboard/support", title: "Get Support", icon: Shield, tint: "bg-green-50 text-green-600" },
];

export function IndividualHome({ account }: { account: AccountProfile }) {
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  const [bookings, setBookings] = useState<DashBooking[]>([]);
  const [profile, setProfile] = useState(account);
  const [notices, setNotices] = useState<AccountNotice[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [question, setQuestion] = useState("");

  useEffect(() => {
    const done = ["profile", profile.emailVerified ? "email" : ""].filter(Boolean);
    setTasks(loadChecklist(profile.email, individualTasks, done));
    void syncBookings(profile.email).then(setBookings);
    void loadAccountNotices().then(setNotices);
    void fetch("/api/requests").then(async (response) => {
      if (!response.ok) return;
      const body = (await response.json()) as { requests?: ServiceRequest[] };
      setRequests(body.requests ?? []);
    }).catch(() => undefined);
  }, [profile]);

  useEffect(() => {
    if (tasks.length === 0) return;
    saveChecklist(profile.email, tasks);
  }, [profile.email, tasks]);

  const profileChecks = [
    { label: "Email Verified", done: profile.emailVerified },
    { label: "Phone Number", done: Boolean(profile.phone) },
    { label: "Upload Profile Picture", done: Boolean(profile.avatarUrl) },
    { label: "Add Address", done: Boolean(profile.postcode) },
    { label: "Nationality", done: Boolean(profile.countryIso) },
  ];
  const progress = Math.round((profileChecks.filter((item) => item.done).length / profileChecks.length) * 100);
  const requestRows = requests.map((item) => ({
    id: item.id,
    service: requestKindLabel(item.kind),
    status: item.status.replaceAll("_", " "),
    partner: "SettlingIN",
    date: requestDate(item.createdAt),
    href: continueHref(item.kind),
    open: !["closed", "completed", "cancelled"].includes(item.status),
  }));
  const bookingRows = bookings.map((booking) => ({
    id: booking.id,
    service: booking.service,
    status: booking.status,
    partner: booking.airport || "SettlingIN",
    date: booking.date,
    href: "/dashboard/bookings",
    open: booking.status !== "Trip Completed" && booking.status !== "Cancelled" && booking.status !== "Completed",
  }));
  const rows = [...requestRows, ...bookingRows.filter((booking) => !requestRows.some((item) => item.id === booking.id))];
  const upcoming = rows.filter((row) => row.open);
  const name = profile.firstName || "there";

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      {profile.emailVerified ? null : (
        <div className="xl:col-span-2">
          <VerifyBanner email={profile.email} onUpdated={async () => { const next = await currentAccount(); if (next) setProfile(next); }} />
        </div>
      )}
      <div className="grid content-start gap-4">
        <section className="relative overflow-hidden rounded-3xl bg-[#123a73] text-white">
          <img src="/marketing/hero-arrivals.jpg" alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="relative grid gap-4 p-6 sm:p-8">
            <div>
              <h1 className="text-3xl font-extrabold tracking-[-0.04em] sm:text-4xl">Welcome back, {name}!</h1>
              <p className="mt-2 text-sm text-white/90">Let&apos;s continue your journey of settling into the UK.</p>
            </div>
            <div className="max-w-xl rounded-2xl bg-white/15 p-4 backdrop-blur">
              <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>Profile Completion: {progress}%</span>
                <Link href="/dashboard/profile" className="inline-flex min-h-10 items-center rounded-full bg-[#2f6bff] px-4 text-sm font-semibold">Complete Profile</Link>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/30"><div className="h-full rounded-full bg-[#3d8bfd]" style={{ width: `${progress}%` }} /></div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-[#2f6bff]" /> Quick Actions</h2>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {quickActions.map((action) => (
              <li key={action.title}>
                <Link href={action.href} className="grid h-full justify-items-center gap-2 rounded-2xl border border-[#eef2f7] bg-[#fbfcfe] px-2 py-4 text-center text-xs font-semibold hover:border-[#c9dbff]">
                  <span className={`grid h-10 w-10 place-items-center rounded-2xl ${action.tint}`}><action.icon className="h-5 w-5" /></span>
                  {action.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">My Requests</h2><Link href="/dashboard/bookings" className="text-xs font-semibold text-[#2f6bff]">View All</Link></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead className="text-xs text-[#6b7c90]"><tr><th className="py-2 font-medium">Service</th><th className="font-medium">Status</th><th className="font-medium">Partner</th><th className="font-medium">Date</th><th className="font-medium">Action</th></tr></thead>
                <tbody>
                  {rows.slice(0, 4).map((row) => (
                    <tr key={row.id} className="border-t border-[#f0f4f8]">
                      <td className="py-3 font-medium">{row.service}</td>
                      <td><StatusPill status={row.status} /></td>
                      <td className="text-[#52657c]">{row.partner}</td>
                      <td className="text-[#52657c]">{row.date}</td>
                      <td><Link href={row.href} className="font-semibold text-[#2f6bff]">View</Link></td>
                    </tr>
                  ))}
                  {rows.length === 0 ? <tr><td colSpan={5} className="py-6 text-sm text-[#6b7c90]">No requests yet. Use Quick Actions to start one.</td></tr> : null}
                </tbody>
              </table>
            </div>
          </section>
          <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Upcoming Appointments</h2><Link href="/dashboard/bookings" className="text-xs font-semibold text-[#2f6bff]">View All</Link></div>
            <ul className="grid gap-3">
              {upcoming.slice(0, 3).map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 rounded-2xl bg-[#f7f9fc] px-3 py-3">
                  <span><span className="block text-sm font-semibold">{row.service}</span><span className="block text-xs text-[#6b7c90]">{row.date}</span></span>
                  <span className="rounded-full bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-700">Upcoming</span>
                </li>
              ))}
              {upcoming.length === 0 ? <li className="text-sm text-[#6b7c90]">No upcoming appointments.</li> : null}
            </ul>
          </section>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-3xl bg-gradient-to-r from-[#efe9ff] to-[#f7f4ff] p-5">
            <h2 className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-[#6d4aff]" /> Ask SettlingAI</h2>
            <p className="mt-1 text-sm text-[#5c6d80]">What would you like help with today?</p>
            <form className="mt-4 flex gap-2" action="/dashboard/assistant">
              <input name="q" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask anything..." className="min-h-11 flex-1 rounded-full border border-white bg-white px-4 text-sm" />
              <button type="submit" className="grid h-11 w-11 place-items-center rounded-full bg-[#6d4aff] text-white" aria-label="Ask">→</button>
            </form>
            <p className="mt-3 text-xs text-[#6b7c90]">Try asking:</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {starterPrompts.slice(0, 3).map((prompt) => <Link key={prompt} href={`/dashboard/assistant?q=${encodeURIComponent(prompt)}`} className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#3d4f68]">{prompt}</Link>)}
            </div>
          </section>
          <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
            <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Recommended For You</h2><Link href="/knowledge" className="text-xs font-semibold text-[#2f6bff]">View All</Link></div>
            <ul className="grid gap-3 sm:grid-cols-3">
              {[
                ["/accommodation", "Apartments", "Homes for your first city.", "/marketing/guide-home.jpg"],
                ["/recruitment", "Jobs", "Roles you can apply for.", "/marketing/guide-letter.jpg"],
                ["/knowledge", "Transport", "How to get around.", "/marketing/guide-bus.jpg"],
              ].map(([href, title, body, image]) => (
                <li key={title}><Link href={href} className="block"><img src={image} alt="" className="h-20 w-full rounded-xl object-cover" /><p className="mt-2 text-xs font-semibold">{title}</p><p className="text-[11px] text-[#6b7c90]">{body}</p></Link></li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <aside className="grid content-start gap-4">
        <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Your Notifications</h2><Link href="/dashboard/notifications" className="text-xs font-semibold text-[#2f6bff]">View All</Link></div>
          <ul className="grid gap-3">
            {notices.slice(0, 4).map((notice) => <li key={notice.id} className="text-sm"><p className="font-medium">{notice.title}</p><p className="text-xs text-[#6b7c90]">{notice.body}</p></li>)}
            {notices.length === 0 ? <li className="text-sm text-[#6b7c90]">Welcome to SettlingIN. Your updates will appear here.</li> : null}
          </ul>
        </section>
        <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold">Your Journey</h2><Link href="/dashboard/checklist" className="text-xs font-semibold text-[#2f6bff]">View Details</Link></div>
          <ol className="grid gap-2">
            {tasks.map((task, index) => (
              <li key={task.id}>
                <button type="button" onClick={() => setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))} className="flex w-full items-center gap-2 text-left text-sm">
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${task.done ? "bg-emerald-500 text-white" : "bg-[#e8eef6] text-[#52657c]"}`}>{task.done ? "✓" : index + 1}</span>
                  <span className={task.done ? "text-[#1b2b41]" : "text-[#52657c]"}>{task.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
        <section className="rounded-3xl border border-[#e6edf5] bg-white p-4">
          <h2 className="text-sm font-semibold">Profile Completion Checklist</h2>
          <div className="my-4 grid place-items-center">
            <div className="grid h-24 w-24 place-items-center rounded-full" style={{ background: `conic-gradient(#22c55e ${progress * 3.6}deg, #e8eef6 0)` }}>
              <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-lg font-extrabold">{progress}%</span>
            </div>
          </div>
          <ul className="grid gap-2 text-sm">
            {profileChecks.map((item) => <li key={item.label} className="flex items-center gap-2"><span className={item.done ? "text-emerald-500" : "text-[#c5d0dc]"}>{item.done ? "✓" : "○"}</span>{item.label}</li>)}
          </ul>
        </section>
      </aside>
    </div>
  );
}

function requestDate(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(date);
}

function StatusPill({ status }: { status: string }) {
  const tone = /complete|confirm|picked/i.test(status) ? "bg-emerald-50 text-emerald-700" : /cancel/i.test(status) ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700";
  return <span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${tone}`}>{status}</span>;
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
      <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{audience} Real-time notifications, booking management, and AI assistance live in the app.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <span className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Download for iPhone</span>
        <span className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">Download for Android</span>
      </div>
    </section>
  );
}
