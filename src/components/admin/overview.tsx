"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AdminAnalytics, AnalyticsRange, Point, Trend } from "@/lib/admin/analytics";

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

const filters: { id: AnalyticsRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "90d", label: "Last 90 Days" },
  { id: "month", label: "This Month" },
  { id: "last-month", label: "Last Month" },
  { id: "custom", label: "Custom Date Range" },
];

const actions = [
  { href: "/admin/verification", label: "Approve Partners" },
  { href: "/admin/pickups", label: "View Airport Pickup Requests" },
  { href: "/admin/notifications", label: "Create Announcement" },
  { href: "/admin/message-centre", label: "Send Message" },
  { href: "/admin/messages", label: "View Support Tickets" },
  { href: "/admin/payments", label: "Manage Payments" },
  { href: "/admin/users", label: "Manage Users" },
  { href: "/admin/partners", label: "Manage Partners" },
];

const pieColors = ["#2563eb", "#0f766e", "#d97706", "#7c3aed", "#db2777", "#0891b2", "#4f46e5", "#65a30d", "#ea580c", "#475569", "#be123c"];

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function TrendLine({ trend, updatedAt }: { trend: Trend; updatedAt: string }) {
  const mark = trend.direction === "up" ? "▲" : trend.direction === "down" ? "▼" : "●";
  const tone = trend.direction === "up" ? "text-emerald-700" : trend.direction === "down" ? "text-rose-700" : "text-muted";
  return (
    <p className={`mt-2 text-xs font-semibold ${tone}`}>
      {mark} {trend.change > 0 ? "+" : ""}{trend.change}% <span className="font-medium text-muted">· Updated {stamp(updatedAt)}</span>
    </p>
  );
}

function Kpi({ label, value, detail, trend, updatedAt, live = false }: { label: string; value: string; detail?: string; trend: Trend; updatedAt: string; live?: boolean }) {
  return (
    <article className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
        {live ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><span className="h-2 w-2 rounded-full bg-emerald-500" />Online</span> : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-[-0.04em]">{value}</p>
      {detail ? <p className="mt-1 text-xs leading-5 text-muted">{detail}</p> : null}
      <TrendLine trend={trend} updatedAt={updatedAt} />
    </article>
  );
}

function LineChart({ series }: { series: Point[] }) {
  const peak = Math.max(1, ...series.map((item) => item.value));
  const points = series.map((item, index) => {
    const x = series.length <= 1 ? 50 : (index / (series.length - 1)) * 100;
    const y = 36 - (item.value / peak) * 32;
    return `${x},${y}`;
  }).join(" ");
  return (
    <div>
      <svg viewBox="0 0 100 40" className="h-40 w-full" role="img" aria-label="Trend chart">
        <polyline fill="none" stroke="currentColor" strokeWidth="1.5" className="text-primary" points={points || "0,36 100,36"} />
        {series.map((item, index) => {
          const x = series.length <= 1 ? 50 : (index / (series.length - 1)) * 100;
          const y = 36 - (item.value / peak) * 32;
          return <circle key={`${item.label}-${index}`} cx={x} cy={y} r="1.2" className="fill-primary" />;
        })}
      </svg>
      <div className="mt-2 flex justify-between gap-2 text-[11px] font-semibold text-muted">
        <span>{series[0]?.label}</span>
        <span>{series.at(-1)?.label}</span>
      </div>
    </div>
  );
}

function BarChart({ series }: { series: Point[] }) {
  const peak = Math.max(1, ...series.map((item) => item.value));
  return (
    <div className="flex h-44 items-end gap-1">
      {series.map((item, index) => (
        <div key={item.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <div className="flex h-32 w-full items-end rounded-lg bg-card">
            <div className="w-full rounded-lg bg-primary/80" style={{ height: `${item.value ? Math.max(8, (item.value / peak) * 100) : 0}%` }} title={`${item.label}: ${money(item.value)}`} />
          </div>
          <span className="w-full truncate text-center text-[10px] font-semibold text-muted">{index === 0 || index === series.length - 1 || index % Math.ceil(series.length / 6) === 0 ? item.label : ""}</span>
        </div>
      ))}
    </div>
  );
}

function PieChart({ series, moneyValues = false }: { series: Point[]; moneyValues?: boolean }) {
  const total = series.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const stops = series.map((item, index) => {
    const start = total ? (cursor / total) * 100 : 0;
    cursor += item.value;
    const end = total ? (cursor / total) * 100 : 0;
    return `${pieColors[index % pieColors.length]} ${start}% ${end}%`;
  });
  return (
    <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center">
      <div className="mx-auto h-32 w-32 rounded-full" style={{ background: total ? `conic-gradient(${stops.join(", ")})` : "var(--card, #eef2ff)" }} />
      <ul className="grid gap-1 text-sm">
        {series.map((item, index) => (
          <li key={item.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: pieColors[index % pieColors.length] }} />{item.label}</span>
            <span className="font-semibold">{total ? `${Math.round((item.value / total) * 100)}%` : "0%"}{moneyValues ? ` · ${money(item.value)}` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AdminOverview({ initial }: { initial: AdminAnalytics }) {
  const [data, setData] = useState(initial);
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [growth, setGrowth] = useState<"daily" | "weekly" | "monthly">("daily");
  const [revenueWindow, setRevenueWindow] = useState<"7" | "30" | "90" | "year">("30");
  const [openRequest, setOpenRequest] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let stopped = false;
    const load = () => {
      const params = new URLSearchParams({ range });
      if (range === "custom") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      void fetch(`/api/admin/analytics?${params}`).then(async (response) => {
        const body = (await response.json().catch(() => null)) as AdminAnalytics | { message?: string } | null;
        if (stopped) return;
        if (!response.ok || !body || !("users" in body)) {
          setMessage(body && "message" in body ? body.message || "Dashboard figures could not be refreshed." : "Dashboard figures could not be refreshed.");
          return;
        }
        setMessage("");
        setData(body);
      }).catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 8000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [range, from, to]);

  const revenueBars = useMemo(() => {
    if (revenueWindow === "year") {
      const months = new Map<string, number>();
      for (const point of data.revenueDays) {
        const key = point.label.slice(0, 2);
        months.set(key, (months.get(key) ?? 0) + point.value);
      }
      return [...months.entries()].map(([label, value]) => ({ label, value }));
    }
    const count = Number(revenueWindow);
    return data.revenueDays.slice(-count);
  }, [data.revenueDays, revenueWindow]);

  const selected = data.recentRequests.find((item) => item.id === openRequest) ?? null;
  const flat: Trend = { value: 0, previous: 0, change: 0, direction: "flat" };

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">Dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Live platform figures. This page refreshes on its own as activity comes in.</p>
        </div>
        <p className="text-xs font-semibold text-muted">Last updated {stamp(data.updatedAt)}</p>
      </header>
      {!data.connected ? <p className="rounded-2xl border border-border bg-lavender px-4 py-3 text-sm leading-6">Account totals need an admin sign-in. Requests saved on this server are still shown on their desks.</p> : null}
      {message ? <p className="text-sm font-semibold">{message}</p> : null}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Dashboard date filter">
        {filters.map((item) => (
          <button key={item.id} type="button" onClick={() => setRange(item.id)} className={`min-h-10 rounded-full px-3 text-sm font-semibold ${range === item.id ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>{item.label}</button>
        ))}
      </div>
      {range === "custom" ? (
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-sm font-medium">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3" /></label>
          <label className="grid gap-1 text-sm font-medium">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3" /></label>
        </div>
      ) : null}

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Smart notifications</h2>
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {data.badges.map((badge) => (
            <li key={badge.label}>
              <Link href={badge.href} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 text-sm font-semibold">
                <span>{badge.label}</span>
                <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold ${badge.count > 0 ? "bg-red-600 text-white" : "bg-card text-muted"}`}>{badge.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total Users" value={String(data.users.total)} detail={`${data.users.value} registered in this period`} trend={data.users} updatedAt={data.updatedAt} />
        <Kpi label="New Users" value={String(data.newUsers.today)} detail={`This week ${data.newUsers.week} · This month ${data.newUsers.month}`} trend={data.users} updatedAt={data.updatedAt} />
        <Kpi label="Active Users" value={String(data.activeUsers)} detail="Signed in and active in the last 5 minutes" trend={flat} updatedAt={data.updatedAt} live />
        <Kpi label="Total Partners" value={String(data.partners.approved)} detail={`${data.partners.pending} pending applications`} trend={data.partners.change} updatedAt={data.updatedAt} />
        <Kpi label="Active Partners" value={String(data.activePartners)} detail="Online, approved, and active in the last 5 minutes" trend={flat} updatedAt={data.updatedAt} live />
        <Kpi label="Pending Amount" value={money(data.pendingAmount.pence)} detail={`${data.pendingAmount.count} pending transactions`} trend={data.pendingAmount.change} updatedAt={data.updatedAt} />
        <Kpi label="Total Revenue" value={money(data.revenue.lifetime)} detail={`Today ${money(data.revenue.today)} · Week ${money(data.revenue.week)} · Month ${money(data.revenue.month)}`} trend={data.revenue.change} updatedAt={data.updatedAt} />
        <Kpi label="Airport Pickup Requests" value={String(data.pickups.total)} detail={`Waiting ${data.pickups.waiting} · Assigned ${data.pickups.assigned} · In progress ${data.pickups.progress} · Completed ${data.pickups.completed} · Cancelled ${data.pickups.cancelled}`} trend={flat} updatedAt={data.updatedAt} />
        <Kpi label="Service Requests" value={String(data.services.total)} detail={`Open ${data.services.open} · Assigned ${data.services.assigned} · Completed ${data.services.completed}`} trend={flat} updatedAt={data.updatedAt} />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">User Growth</h2>
            <div className="flex gap-1">
              {(["daily", "weekly", "monthly"] as const).map((item) => (
                <button key={item} type="button" onClick={() => setGrowth(item)} className={`rounded-full px-3 py-1 text-xs font-semibold ${growth === item ? "bg-primary text-primary-foreground" : "bg-card"}`}>{item}</button>
              ))}
            </div>
          </div>
          <div className="mt-3"><LineChart series={data.userGrowth[growth]} /></div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">Service Distribution</h2>
          <div className="mt-3"><PieChart series={data.serviceShare} /></div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">Revenue by Service</h2>
          <div className="mt-3"><PieChart series={data.revenueShare} moneyValues /></div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Revenue</h2>
            <div className="flex flex-wrap gap-1">
              {([["7", "7 Days"], ["30", "30 Days"], ["90", "90 Days"], ["year", "This Year"]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setRevenueWindow(id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${revenueWindow === id ? "bg-primary text-primary-foreground" : "bg-card"}`}>{label}</button>
              ))}
            </div>
          </div>
          <div className="mt-3"><BarChart series={revenueBars} /></div>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold">User vs Partner Growth</h2>
          <div className="mt-4 grid grid-cols-6 gap-3">
            {data.growthCompare.map((item) => {
              const peak = Math.max(1, ...data.growthCompare.flatMap((row) => [row.users, row.partners]));
              return (
                <div key={item.label} className="grid gap-2">
                  <div className="flex h-28 items-end gap-1">
                    <div className="flex-1 rounded-t-lg bg-primary/80" style={{ height: `${item.users ? Math.max(8, (item.users / peak) * 100) : 0}%` }} title={`Users ${item.users}`} />
                    <div className="flex-1 rounded-t-lg bg-emerald-600/80" style={{ height: `${item.partners ? Math.max(8, (item.partners / peak) * 100) : 0}%` }} title={`Partners ${item.partners}`} />
                  </div>
                  <p className="text-center text-[11px] font-semibold text-muted">{item.label}</p>
                  <p className="text-center text-xs">{item.users} / {item.partners}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Blue is new users. Green is new partners.</p>
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">Recent Activities</h2>
          <ul className="mt-3 grid gap-2">
            {data.activities.length === 0 ? <li className="text-sm text-muted">No recent activity yet.</li> : data.activities.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="block rounded-xl bg-card px-3 py-2">
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="block text-xs text-muted">{item.detail} · {stamp(item.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-2xl border border-border bg-surface p-4">
          <h2 className="text-sm font-semibold">Recent Service Requests</h2>
          <ul className="mt-3 grid gap-2">
            {data.recentRequests.length === 0 ? <li className="text-sm text-muted">No service requests yet.</li> : data.recentRequests.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setOpenRequest(item.id)} className="flex w-full items-start justify-between gap-3 rounded-xl bg-card px-3 py-2 text-left">
                  <span>
                    <span className="block text-sm font-semibold">{item.name}</span>
                    <span className="block text-xs text-muted">{item.service} · {stamp(item.date)}</span>
                  </span>
                  <span className="text-xs font-semibold capitalize">{item.status}</span>
                </button>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <h2 className="text-lg font-semibold sm:col-span-2 xl:col-span-3">Financial Overview</h2>
        {[
          ["Total Revenue", money(data.finance.revenue)],
          ["Pending Amount", money(data.finance.pending)],
          ["Paid to Partners", money(data.finance.paid)],
          ["Outstanding Payouts", money(data.finance.outstanding)],
          ["Refunds", money(data.finance.refunds)],
          ["Average Booking Value", money(data.finance.average)],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
            <p className="mt-2 text-2xl font-semibold tracking-[-0.04em]">{value}</p>
          </article>
        ))}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Quick Actions</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {actions.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{item.label}</Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Request desks</h2>
        <p className="mt-1 text-sm text-muted">Each request type opens in its own desk. Counts are every request of that type.</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {data.desks.map((lane) => (
            <li key={lane.href}>
              <Link href={lane.href} className="block rounded-2xl border border-border bg-surface p-4 hover:border-primary">
                <span className="block text-2xl font-semibold tracking-[-0.04em]">{lane.value}</span>
                <span className="mt-1 block text-sm font-semibold">{lane.label}</span>
                <span className="mt-2 block text-xs font-semibold text-primary">Open desk →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOpenRequest("")}>
          <aside role="dialog" aria-modal="true" aria-labelledby="request-detail-title" className="flex h-full w-full max-w-md flex-col bg-surface p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{selected.service}</p>
                <h2 id="request-detail-title" className="text-xl font-semibold">{selected.name}</h2>
              </div>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setOpenRequest("")}>Close</button>
            </div>
            <dl className="mt-5 grid gap-3 text-sm">
              <div><dt className="text-muted">Date</dt><dd className="font-medium">{stamp(selected.date)}</dd></div>
              <div><dt className="text-muted">Status</dt><dd className="font-medium capitalize">{selected.status}</dd></div>
              <div><dt className="text-muted">Details</dt><dd className="font-medium">{selected.summary || "No summary on this request."}</dd></div>
            </dl>
            <Link href={selected.href} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Open full details</Link>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
