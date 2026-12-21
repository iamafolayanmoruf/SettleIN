"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { VerifyBanner } from "@/components/dashboard/verify-banner";
import type { AccountProfile } from "@/lib/auth/types";
import { individualTasks, loadChecklist, saveChecklist, syncBookings, type ChecklistItem, type DashBooking } from "@/lib/dashboard/model";
import { starterPrompts } from "@/lib/assistant/types";
import { readThreads, type StoredThread } from "@/lib/assistant/store";
import { becomePartner, currentAccount } from "@/lib/auth/client";
import { loadAccountNotices, type AccountNotice } from "@/lib/partner/notices";
import { requestKindLabel, type ServiceRequest } from "@/lib/requests/shared";

const quickActions = [
  { href: "/accommodation", title: "Accommodation Assistance", body: "Find your place", icon: "/dashboard/icons/95ae1c335291eefb.svg", tint: "bg-[#eaf2ff]" },
  { href: "/recruitment", title: "Job Support", body: "Make your next move", icon: "/dashboard/icons/5334b0af52859d2d.svg", tint: "bg-[#e8f8f1]" },
  { href: "/airport-pickup", title: "Airport Pickup", body: "Arrive with ease", icon: "/dashboard/icons/1b04697303b23287.svg", tint: "bg-[#fff3e5]" },
  { href: "/dashboard/assistant", title: "SettlingAI", body: "Ask a question", icon: "/dashboard/icons/0a814c521e69ad13.svg", tint: "bg-[#f1ecff]" },
  { href: "/recruitment", title: "CV Assistance", body: "Put your best foot forward", icon: "/dashboard/icons/aa03e5645ba5ac57.svg", tint: "bg-[#f1ecff]" },
  { href: "/knowledge/opening-a-bank-account", title: "Fast Bank Account Setup", body: "Get your money sorted", icon: "/dashboard/icons/e93d1fc00ba782e2.svg", tint: "bg-[#eaf2ff]" },
  { href: "/knowledge/tax-code", title: "Tax Guidance", body: "Understand the basics", icon: "/dashboard/icons/57d2a5e37046c36b.svg", tint: "bg-[#fff3e5]" },
  { href: "/knowledge/buses-and-trains", title: "Public Transport", body: "Get around confidently", icon: "/dashboard/icons/c003e8cb1c38ddfa.svg", tint: "bg-[#e5f7f7]" },
  { href: "/driving-lessons", title: "Driving Licence Assistant", body: "Get road-ready", icon: "/dashboard/icons/6001e314a802771e.svg", tint: "bg-[#eaf2ff]" },
  { href: "/assistance", title: "Personal Assistant", body: "Get tailored support", icon: "/dashboard/icons/765cdce5b3de1988.svg", tint: "bg-[#fdeef0]" },
  { href: "/knowledge/bills-and-council-tax", title: "Utilities Setup", body: "Make your house a home", icon: "/dashboard/icons/a65e6466f045b253.svg", tint: "bg-[#fff3e5]" },
  { href: "/blog", title: "Community", body: "Find your people", icon: "/dashboard/icons/3b5d943aa521724f.svg", tint: "bg-[#e8f8f1]" },
];

const guides = [
  { href: "/knowledge/renting-a-home", title: "Accommodation Guide", body: "Find a place that feels like home", tint: "bg-[#eaf2ff]", icon: "/dashboard/icons/42bea928a11ed5a4.svg" },
  { href: "/knowledge/opening-a-bank-account", title: "Banking Guide", body: "Set up and manage your money", tint: "bg-[#e8f8f1]", icon: "/dashboard/icons/4e010e056037374f.svg" },
  { href: "/knowledge/tax-code", title: "Tax Guide", body: "Understand the essentials", tint: "bg-[#fff3e5]", icon: "/dashboard/icons/2666d76969272fde.svg" },
  { href: "/knowledge/driving-in-the-uk", title: "Driving Guide", body: "Get ready for UK roads", tint: "bg-[#eaf2ff]", icon: "/dashboard/icons/42bea928a11ed5a4.svg" },
  { href: "/knowledge/buses-and-trains", title: "Transport Guide", body: "Travel with confidence", tint: "bg-[#e8f8f1]", icon: "/dashboard/icons/4e010e056037374f.svg" },
  { href: "/knowledge/groceries", title: "Grocery Guide", body: "Make your first shop easier", tint: "bg-[#fff3e5]", icon: "/dashboard/icons/2666d76969272fde.svg" },
  { href: "/knowledge/bills-and-council-tax", title: "Utilities", body: "Set up your home", tint: "bg-[#eaf2ff]", icon: "/dashboard/icons/42bea928a11ed5a4.svg" },
  { href: "/knowledge/career-growth", title: "Career Growth", body: "Build your future at work", tint: "bg-[#e8f8f1]", icon: "/dashboard/icons/4e010e056037374f.svg" },
  { href: "/knowledge/community", title: "Community", body: "Connect and feel at home", tint: "bg-[#fff3e5]", icon: "/dashboard/icons/2666d76969272fde.svg" },
];

const partnerOffers = [
  { id: "airport_driver", label: "Drivers" },
  { id: "recruitment", label: "Recruitment agencies" },
  { id: "accommodation", label: "Estate agents" },
  { id: "personal_assistant", label: "Personal assistants" },
  { id: "driving_instructor", label: "Driving instructors" },
  { id: "other", label: "Moving companies" },
];

const communities = [
  { href: "/knowledge/community", label: "Local Communities" },
  { href: "/blog", label: "Student Groups" },
  { href: "/blog", label: "Volunteer Opportunities" },
  { href: "/blog", label: "Faith Groups" },
  { href: "/knowledge/career-growth", label: "Networking Events" },
];

export function IndividualHome({ account }: { account: AccountProfile }) {
  const [tasks, setTasks] = useState<ChecklistItem[]>([]);
  const [bookings, setBookings] = useState<DashBooking[]>([]);
  const [profile, setProfile] = useState(account);
  const [notices, setNotices] = useState<AccountNotice[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [threads, setThreads] = useState<StoredThread[]>([]);
  const [question, setQuestion] = useState("");
  const [partnerRole, setPartnerRole] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState("");

  useEffect(() => {
    const done = ["profile", profile.emailVerified ? "email" : ""].filter(Boolean);
    setTasks(loadChecklist(profile.email, individualTasks, done));
    void syncBookings(profile.email).then(setBookings);
    void loadAccountNotices().then(setNotices);
    setThreads(readThreads(profile.email));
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

  const checks = [
    profile.emailVerified,
    Boolean(profile.phone),
    Boolean(profile.avatarUrl),
    Boolean(profile.postcode),
    Boolean(profile.firstName && profile.lastName),
  ];
  const profileProgress = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const journeyDone = tasks.filter((task) => task.done).length;
  const name = profile.firstName || "there";
  const requestRows = requests.map((item) => ({
    id: item.id,
    service: item.kind === "support" ? item.title || "Support" : requestKindLabel(item.kind),
    status: item.kind === "job" ? (item.status === "matches_found" ? "Details sent" : "Job request sent") : requestStatus(item.status),
    partner: "Support team",
    date: requestDate(item.createdAt),
    href: `/dashboard/requests/${item.id}`,
    progress: item.kind === "job" ? (item.status === "matches_found" ? 100 : 0) : requestProgress(item.status),
  }));
  const bookingRows = bookings.map((booking) => ({
    id: booking.id,
    service: booking.service,
    status: requestStatus(booking.status),
    partner: "Support team",
    date: booking.date,
    href: "/dashboard/bookings",
    progress: requestProgress(booking.status),
    open: booking.status !== "Trip Completed" && booking.status !== "Cancelled" && booking.status !== "Completed",
  }));
  const rows = [...requestRows, ...bookingRows.filter((booking) => !requestRows.some((item) => item.id === booking.id))];
  const upcoming = bookingRows.filter((row) => row.open);

  return (
    <div className="grid gap-8">
      {profile.emailVerified ? null : (
        <VerifyBanner email={profile.email} onUpdated={async () => { const next = await currentAccount(); if (next) setProfile(next); }} />
      )}
      <header>
        <h1 className="text-[26px] font-bold tracking-[-0.03em]">Welcome back, {name}.</h1>
        <p className="mt-2 text-sm text-[#6d7f96]">Your next chapter is taking shape.</p>
      </header>
      <section className="relative overflow-hidden rounded-[20px] bg-[#2157cd] px-7 py-6 text-white">
        <div className="absolute top-[-70px] right-[-40px] h-80 w-[430px] rounded-full bg-[#2b68e6]" aria-hidden="true" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_340px] lg:items-center">
          <div>
            <p className="text-[10px] font-bold tracking-wide text-[#c9dbff]">YOUR JOURNEY, ONE STEP AT A TIME</p>
            <p className="mt-3 max-w-xl text-[22px] font-bold leading-snug">Let&apos;s continue your journey of settling successfully in the UK.</p>
            <p className="mt-3 text-[13px] text-[#e3ecff]">We&apos;ll help you find your next step, whenever you need it.</p>
            <Link href="/dashboard/profile" className="mt-5 inline-flex h-9 items-center rounded-xl bg-white px-4 text-xs font-semibold text-[#2463eb]">Complete Profile →</Link>
          </div>
          <div className="rounded-[15px] bg-white p-4 text-[#102443]">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#899ab0]"><span>PROFILE COMPLETION</span><span className="text-sm text-[#102443]">{profileProgress}%</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eaf0f8]"><div className="h-full rounded-full bg-[#2463eb]" style={{ width: `${profileProgress}%` }} /></div>
            <div className="mt-4 flex items-center justify-between text-[10px] font-bold text-[#899ab0]"><span>RELOCATION PROGRESS</span><span className="text-[13px] text-[#102443]">{journeyDone} of {Math.max(tasks.length, 12)}</span></div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eaf0f8]"><div className="h-full rounded-full bg-[#25a576]" style={{ width: `${tasks.length ? (journeyDone / tasks.length) * 100 : 0}%` }} /></div>
            <p className="mt-3 text-[11px] text-[#6d7f96]">You&apos;ve made a great start.</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-[19px] font-bold">Quick actions</h2><p className="mt-1 text-[13px] text-[#6d7f96]">Practical support, right when you need it.</p></div>
          <Link href="/services" className="text-xs font-semibold text-[#2463eb]">Explore all services →</Link>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {quickActions.map((action) => (
            <li key={action.title}>
              <Link href={action.href} className="flex h-[88px] items-start gap-3 rounded-[14px] border border-[#e6ecf3] bg-white p-3">
                <span className={`grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] ${action.tint}`}><img src={action.icon} alt="" width={20} height={20} /></span>
                <span className="min-w-0"><span className="block text-[13px] font-semibold">{action.title}</span><span className="mt-1 block text-[11px] text-[#6d7f96]">{action.body}</span></span>
                <span className="ml-auto text-sm text-[#a4b1c2]" aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-[19px] font-bold">My requests</h2><p className="mt-1 text-[13px] text-[#6d7f96]">Keep track of support you&apos;ve requested.</p></div>
          <Link href="/dashboard/bookings" className="text-xs font-semibold text-[#2463eb]">View all requests →</Link>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-[#e6ecf3] bg-white">
          <table className="w-full min-w-[44rem] text-left">
            <thead className="text-[10px] font-bold tracking-wide text-[#99a8b9]"><tr className="border-b border-[#e6ecf3]"><th className="px-5 py-4 font-bold">SERVICE</th><th className="font-bold">STATUS</th><th className="font-bold">TEAM</th><th className="font-bold">DATE</th><th className="font-bold">PROGRESS</th><th className="px-5 font-bold" /></tr></thead>
            <tbody>
              {rows.slice(0, 4).map((row) => (
                <tr key={row.id} className="border-b border-[#eef2f7] last:border-0">
                  <td className="px-5 py-4 text-xs font-semibold">{row.service}</td>
                  <td><StatusPill status={row.status} /></td>
                  <td className="text-xs text-[#6d7f96]">{row.partner}</td>
                  <td className="text-xs text-[#6d7f96]">{row.date}</td>
                  <td>
                    <span className="flex items-center gap-2">
                      <span className="h-1.5 w-28 overflow-hidden rounded-full bg-[#ebf0f6]"><span className={`block h-full rounded-full ${row.status === "Confirmed" ? "bg-[#25a576]" : "bg-[#2463eb]"}`} style={{ width: `${row.progress}%` }} /></span>
                      <span className="text-[11px] text-[#6d7f96]">{row.progress}%</span>
                    </span>
                  </td>
                  <td className="px-5 text-right"><Link href={row.href} className="text-[11px] font-semibold text-[#2463eb]">View details →</Link></td>
                </tr>
              ))}
              {rows.length === 0 ? <tr><td colSpan={6} className="px-5 py-8 text-sm text-[#6d7f96]">No requests yet. Use Quick actions when you are ready.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-[19px] font-bold">Knowledge Centre</h2><p className="mt-1 text-[13px] text-[#6d7f96]">Friendly guides for everyday life in the UK.</p></div>
          <Link href="/knowledge" className="text-xs font-semibold text-[#2463eb]">Browse all guides →</Link>
        </div>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {guides.map((guide) => (
            <li key={guide.title}>
              <Link href={guide.href} className="flex h-[72px] items-center gap-3 rounded-[13px] border border-[#e6ecf3] bg-white px-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[11px] ${guide.tint}`}><img src={guide.icon} alt="" width={20} height={20} /></span>
                <span className="min-w-0"><span className="block text-[13px] font-semibold">{guide.title}</span><span className="block text-[11px] text-[#6d7f96]">{guide.body}</span></span>
                <span className="ml-auto text-sm text-[#a4b1c2]" aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-[19px] font-bold">Your support network</h2>
        <p className="mt-1 text-[13px] text-[#6d7f96]">Helpful answers and welcoming connections.</p>
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.9fr_1fr]">
          <div className="overflow-hidden rounded-2xl border border-[#e6ecf3] bg-white">
            <div className="flex items-center gap-3 border-b border-[#e6ecf3] px-4 py-4">
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-[#2463eb]"><img src="/dashboard/icons/162b2a682861b6eb.svg" alt="" width={20} height={20} /></span>
              <span><span className="block text-[15px] font-bold">SettlingAI</span><span className="block text-[11px] text-[#6d7f96]">Your personal relocation assistant</span></span>
              <Link href="/dashboard/assistant" className="ml-auto text-[11px] font-semibold text-[#2463eb]">Open full chat ↗</Link>
            </div>
            <div className="grid md:grid-cols-[172px_1fr]">
              <div className="bg-[#fafbfd] p-4">
                <p className="text-[9px] font-bold tracking-wide text-[#9aa9ba]">{threads.length ? "RECENT CHATS" : "TRY ASKING"}</p>
                <ul className="mt-3 grid gap-3">
                  {(threads.length ? threads.slice(0, 3).map((thread) => thread.title) : starterPrompts.slice(0, 3)).map((title) => (
                    <li key={title}><Link href={`/dashboard/assistant?q=${encodeURIComponent(title)}`} className="text-[11px] font-medium text-[#102443]">{title}</Link></li>
                  ))}
                </ul>
                <Link href="/dashboard/assistant" className="mt-6 inline-flex text-[11px] font-semibold text-[#2463eb]">＋ New chat</Link>
              </div>
              <div className="p-4">
                <p className="text-[13px] font-semibold">Hi {name}, what can I help you with today?</p>
                <div className="mt-4 flex items-center gap-1" aria-hidden="true">
                  {[0.11, 0.2, 0.29].map((start) => (
                    <motion.span key={start} className="h-1.5 w-1.5 rounded-full bg-[#6f8db5]" initial={{ opacity: 0.35 }} animate={{ opacity: [0.35, 1, 0.35, 1, 0.35, 0.35] }} transition={{ duration: 2, times: [0, start, start + 0.11, start + 0.45, start + 0.56, 1], ease: "easeInOut", repeat: Infinity }} />
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {starterPrompts.slice(0, 2).map((prompt) => <Link key={prompt} href={`/dashboard/assistant?q=${encodeURIComponent(prompt)}`} className="rounded-full border border-[#e6ecf3] px-3 py-1.5 text-[10px] font-medium text-[#2463eb]">{prompt}</Link>)}
                </div>
                <form action="/dashboard/assistant" className="mt-4 flex h-9 items-center rounded-[9px] border border-[#dde6f0] px-3">
                  <input name="q" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask anything about settling in the UK..." className="min-w-0 flex-1 bg-transparent text-[11px] outline-none" />
                  <button type="submit" aria-label="Ask SettlingAI"><img src="/dashboard/icons/738e886c89b54519.svg" alt="" width={17} height={17} /></button>
                </form>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-[#e6ecf3] bg-white p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-[#e8f8f1]"><img src="/dashboard/icons/3b5d943aa521724f.svg" alt="" width={20} height={20} /></span>
              <span><span className="block text-[15px] font-bold">Find your community</span><span className="block text-[11px] text-[#6d7f96]">Connect with people who understand.</span></span>
            </div>
            <ul className="mt-4">
              {communities.map((item) => (
                <li key={item.label} className="border-b border-[#eef2f7] last:border-0">
                  <Link href={item.href} className="flex items-center justify-between py-3 text-xs font-medium">{item.label}<span className="text-[#2463eb]">→</span></Link>
                </li>
              ))}
            </ul>
            <Link href="/blog" className="mt-3 inline-flex text-[11px] font-semibold text-[#2463eb]">Explore community →</Link>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-[19px] font-bold">Everything in one place</h2>
        <p className="mt-1 text-[13px] text-[#6d7f96]">Keep important details close at hand.</p>
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.9fr_1fr]">
          <div className="rounded-2xl border border-[#e6ecf3] bg-white p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-[#eaf2ff]"><img src="/dashboard/icons/3d97e903e924808e.svg" alt="" width={20} height={20} /></span>
              <span><span className="block text-[15px] font-bold">Become a Settling Partner</span><span className="block text-[11px] text-[#6d7f96]">Offer a service and help newcomers settle in the UK.</span></span>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {partnerOffers.map((offer) => {
                const selected = partnerRole === offer.id;
                return (
                  <li key={offer.id}>
                    <button type="button" aria-pressed={selected} onClick={() => { setPartnerRole(offer.id); setJoinMessage(""); }} className={`flex h-[45px] w-full items-center rounded-[9px] border px-3 text-left text-[11px] font-medium ${selected ? "border-[#2463eb] bg-[#eaf2ff] text-[#1746b0]" : "border-[#edf1f6] bg-[#fafbfd]"}`}>{offer.label}</button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              disabled={joining}
              onClick={() => {
                const offer = partnerOffers.find((item) => item.id === partnerRole);
                if (!offer) {
                  setJoinMessage("Choose the service you want to offer.");
                  return;
                }
                setJoining(true);
                setJoinMessage("");
                void becomePartner(offer.id).then((result) => {
                  if (!result.ok) {
                    setJoining(false);
                    setJoinMessage(result.message);
                    return;
                  }
                  window.location.assign("/partner/onboarding");
                });
              }}
              className="mt-4 inline-flex h-10 items-center rounded-full bg-[#2463eb] px-4 text-xs font-semibold text-white disabled:opacity-70"
            >
              {joining ? "Opening partner registration…" : "Join the partner network"}
            </button>
            {joinMessage ? <p className="mt-2 text-[11px] text-[#b42318]">{joinMessage}</p> : null}
          </div>
          <div className="rounded-2xl border border-[#e6ecf3] bg-white p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-[38px] w-[38px] place-items-center rounded-[11px] bg-[#fff3e5]"><img src="/dashboard/icons/ff1207e998ffd71c.svg" alt="" width={20} height={20} /></span>
              <span><span className="block text-[15px] font-bold">Appointments</span><span className="block text-[11px] text-[#6d7f96]">Your upcoming plans</span></span>
            </div>
            <ul className="mt-4">
              {upcoming.slice(0, 4).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 border-b border-[#eef2f7] py-3 last:border-0">
                  <span><span className="block text-xs font-semibold">{item.service}</span><span className="block text-[11px] text-[#6d7f96]">{item.date}</span></span>
                  <span className="text-[10px] font-medium text-[#16855f]">{item.status}</span>
                </li>
              ))}
              {upcoming.length === 0 ? <li className="py-6 text-sm text-[#6d7f96]">No upcoming appointments.</li> : null}
            </ul>
            <Link href="/dashboard/bookings" className="mt-3 inline-flex text-[11px] font-semibold text-[#2463eb]">View calendar →</Link>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h2 className="text-[19px] font-bold">Latest updates</h2><p className="mt-1 text-[13px] text-[#6d7f96]">What&apos;s happening across your journey.</p></div>
          <Link href="/dashboard/notifications" className="text-xs font-semibold text-[#2463eb]">View notifications →</Link>
        </div>
        <ul className="grid gap-3 rounded-2xl border border-[#e6ecf3] bg-white p-4 sm:grid-cols-2 xl:grid-cols-4">
          {notices.slice(0, 4).map((notice, index) => (
            <li key={notice.id} className="min-h-[160px]">
              {notice.href ? <Link href={notice.href} className="block">
                <span className={`grid h-[34px] w-[34px] place-items-center rounded-[10px] ${["bg-[#e8f8f1]", "bg-[#eaf2ff]", "bg-[#fff3e5]", "bg-[#f1ecff]"][index % 4]}`}><img src={["/dashboard/icons/3f3f97dd4b689062.svg", "/dashboard/icons/0115c6d6948a3a10.svg", "/dashboard/icons/77b8a2ce8d4e9c60.svg", "/dashboard/icons/e6286d5ca544b35c.svg"][index % 4]} alt="" width={18} height={18} /></span>
                <p className="mt-3 text-xs font-bold">{notice.title}</p>
                <p className="mt-2 text-xs text-[#6d7f96]">{notice.body}</p>
              </Link> : <>
                <span className={`grid h-[34px] w-[34px] place-items-center rounded-[10px] ${["bg-[#e8f8f1]", "bg-[#eaf2ff]", "bg-[#fff3e5]", "bg-[#f1ecff]"][index % 4]}`}><img src={["/dashboard/icons/3f3f97dd4b689062.svg", "/dashboard/icons/0115c6d6948a3a10.svg", "/dashboard/icons/77b8a2ce8d4e9c60.svg", "/dashboard/icons/e6286d5ca544b35c.svg"][index % 4]} alt="" width={18} height={18} /></span>
                <p className="mt-3 text-xs font-bold">{notice.title}</p>
                <p className="mt-2 text-xs text-[#6d7f96]">{notice.body}</p>
              </>}
            </li>
          ))}
          {notices.length === 0 ? <li className="text-sm text-[#6d7f96]">You&apos;re up to date.</li> : null}
        </ul>
      </section>
    </div>
  );
}

function requestStatus(status: string) {
  if (/cancel/i.test(status)) return "Cancelled";
  if (/completed|closed/i.test(status)) return "Completed";
  if (/confirm|picked/i.test(status)) return "Confirmed";
  if (/payment/i.test(status)) return "Payment required";
  if (/review/i.test(status)) return "Under review";
  if (/progress|search|option|pending|replied/i.test(status)) return "In progress";
  return "Submitted";
}

function requestProgress(status: string) {
  const label = requestStatus(status);
  if (label === "Completed" || label === "Cancelled") return 100;
  if (label === "Confirmed") return 88;
  if (label === "Payment required") return 72;
  if (label === "Under review") return 58;
  if (label === "In progress") return 40;
  return 16;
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
