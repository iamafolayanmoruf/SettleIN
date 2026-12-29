"use client";

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MessageSquare,
  Plane,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { AdminAnalytics, AnalyticsRange, Point, Trend } from "@/lib/admin/analytics";
import { canPath, hasPermission } from "@/lib/admin/rbac";

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format(pence / 100);
}

function exactMoney(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

function count(value: number) {
  return new Intl.NumberFormat("en-GB").format(value);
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
  { href: "/admin/verification", label: "Approve Partners", icon: ShieldCheck, tone: "bg-blue-50 text-blue-600" },
  { href: "/admin/pickups", label: "View Airport Requests", icon: Plane, tone: "bg-violet-50 text-violet-600" },
  { href: "/admin/message-centre", label: "Send Message", icon: MessageSquare, tone: "bg-emerald-50 text-emerald-600" },
  { href: "/admin/payments", label: "Manage Payments", icon: Wallet, tone: "bg-orange-50 text-orange-600" },
  { href: "/admin/users", label: "Manage Users", icon: Users, tone: "bg-indigo-50 text-indigo-600" },
  { href: "/admin/partners", label: "Manage Partners", icon: UserRound, tone: "bg-sky-50 text-sky-600" },
  { href: "/admin/notifications", label: "Create Announcement", icon: CalendarDays, tone: "bg-amber-50 text-amber-600" },
  { href: "/admin/messages", label: "View Support Tickets", icon: MessageSquare, tone: "bg-rose-50 text-rose-600" },
];

const pieColors = ["#2563eb", "#f59e0b", "#10b981", "#8b5cf6", "#94a3b8", "#06b6d4", "#ef4444", "#84cc16"];

function clock(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(date);
}

function ago(iso: string) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "";
  const minutes = Math.max(0, Math.round((Date.now() - time) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

function statusTone(status: string) {
  const value = status.toLowerCase();
  if (value.includes("complete") || value.includes("closed") || value.includes("resolved")) return "bg-emerald-50 text-emerald-700";
  if (value.includes("progress") || value.includes("route") || value.includes("assigned")) return "bg-orange-50 text-orange-700";
  if (value.includes("cancel")) return "bg-rose-50 text-rose-700";
  return "bg-blue-50 text-blue-700";
}

function Spark({ series, color }: { series: number[]; color: string }) {
  const peak = Math.max(1, ...series);
  const points = series.map((value, index) => {
    const x = series.length <= 1 ? 50 : (index / (series.length - 1)) * 100;
    const y = 28 - (value / peak) * 22;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg viewBox="0 0 100 32" className="mt-3 h-8 w-full" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" points={points || "0,24 100,24"} />
    </svg>
  );
}

function Change({ trend }: { trend: Trend }) {
  const tone = trend.direction === "down" ? "text-rose-600" : "text-emerald-600";
  const mark = trend.direction === "down" ? "↓" : "↑";
  return <span className={`text-xs font-semibold ${tone}`}>{mark} {Math.abs(trend.change)}%</span>;
}

function DualLine({ users, partners }: { users: Point[]; partners: Point[] }) {
  const peak = Math.max(1, ...users.map((item) => item.value), ...partners.map((item) => item.value));
  const path = (series: Point[]) => series.map((item, index) => {
    const x = series.length <= 1 ? 50 : (index / (series.length - 1)) * 100;
    const y = 78 - (item.value / peak) * 64;
    return `${x},${y}`;
  }).join(" ");
  const ticks = users.filter((_, index) => index === 0 || index === users.length - 1 || index % Math.max(1, Math.ceil(users.length / 5)) === 0);
  return (
    <div>
      <svg viewBox="0 0 100 86" className="h-52 w-full" role="img" aria-label="User and partner growth">
        {[14, 30, 46, 62, 78].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="#e6eef6" strokeWidth="0.4" />)}
        <polyline fill="none" stroke="#2563eb" strokeWidth="1.6" points={path(users)} />
        <polyline fill="none" stroke="#8b5cf6" strokeWidth="1.6" points={path(partners)} />
        {users.map((item, index) => {
          const x = users.length <= 1 ? 50 : (index / (users.length - 1)) * 100;
          const y = 78 - (item.value / peak) * 64;
          return <circle key={`u-${item.label}-${index}`} cx={x} cy={y} r="1.3" fill="#2563eb" />;
        })}
        {partners.map((item, index) => {
          const x = partners.length <= 1 ? 50 : (index / (partners.length - 1)) * 100;
          const y = 78 - (item.value / peak) * 64;
          return <circle key={`p-${item.label}-${index}`} cx={x} cy={y} r="1.3" fill="#8b5cf6" />;
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] font-medium text-muted">
        {ticks.map((item) => <span key={item.label}>{item.label}</span>)}
      </div>
    </div>
  );
}

function Donut({ series }: { series: Point[] }) {
  const total = series.reduce((sum, item) => sum + item.value, 0);
  let cursor = 0;
  const stops = series.map((item, index) => {
    const start = total ? (cursor / total) * 100 : 0;
    cursor += item.value;
    const end = total ? (cursor / total) * 100 : 0;
    return `${pieColors[index % pieColors.length]} ${start}% ${end}%`;
  });
  return (
    <div className="grid gap-4 sm:grid-cols-[9.5rem_minmax(0,1fr)] sm:items-center">
      <div className="relative mx-auto h-36 w-36 rounded-full" style={{ background: total ? `conic-gradient(${stops.join(", ")})` : "#e8eef6" }}>
        <div className="absolute inset-7 grid place-items-center rounded-full bg-surface text-center">
          <span className="text-lg font-semibold">{count(total)}</span>
        </div>
      </div>
      <ul className="grid gap-2 text-sm">
        {series.map((item, index) => (
          <li key={item.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: pieColors[index % pieColors.length] }} />
              <span className="break-words">{item.label}</span>
            </span>
            <span className="font-semibold">{total ? `${Math.round((item.value / total) * 100)}%` : "0%"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RevenueBars({ series }: { series: Point[] }) {
  const peak = Math.max(1, ...series.map((item) => item.value));
  const [active, setActive] = useState<Point | null>(null);
  return (
    <div className="relative">
      {active ? (
        <div className="absolute top-0 right-0 rounded-xl bg-[#10233a] px-3 py-2 text-xs font-semibold text-white shadow-lg">
          <p>{money(active.value)}</p>
          <p className="font-medium text-white/70">{active.label}</p>
        </div>
      ) : null}
      <div className="flex h-52 items-end gap-1 pt-8">
        {series.map((item, index) => (
          <button
            key={`${item.label}-${index}`}
            type="button"
            className="flex min-w-0 flex-1 flex-col items-center gap-1"
            onMouseEnter={() => setActive(item)}
            onFocus={() => setActive(item)}
            onMouseLeave={() => setActive(null)}
            aria-label={`${item.label} ${money(item.value)}`}
          >
            <span className="flex h-40 w-full items-end">
              <span className="w-full rounded-t-md bg-[#3b82f6]" style={{ height: `${item.value ? Math.max(6, (item.value / peak) * 100) : 2}%` }} />
            </span>
            <span className="w-full break-words text-center text-[10px] font-medium leading-3 text-muted">{index === 0 || index === series.length - 1 || index % Math.max(1, Math.ceil(series.length / 5)) === 0 ? item.label : ""}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function groupedShare(series: Point[]) {
  const ranked = [...series].filter((item) => item.value > 0).sort((a, b) => b.value - a.value);
  if (ranked.length <= 5) return ranked.length ? ranked : [{ label: "No bookings yet", value: 0 }];
  const top = ranked.slice(0, 4);
  const rest = ranked.slice(4).reduce((sum, item) => sum + item.value, 0);
  return [...top, { label: "Others", value: rest }];
}

export function AdminOverview({ initial, permissions = [] }: { initial: AdminAnalytics; permissions?: string[] }) {
  const [data, setData] = useState(initial);
  const [range, setRange] = useState<AnalyticsRange>("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [growthWindow, setGrowthWindow] = useState<"7" | "30" | "90" | "year">("30");
  const [revenueWindow, setRevenueWindow] = useState<"7" | "30" | "90" | "year">("30");
  const [openRequest, setOpenRequest] = useState("");
  const [message, setMessage] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let stopped = false;
    const load = () => {
      const params = new URLSearchParams({ range });
      if (range === "custom") {
        if (from) params.set("from", from);
        if (to) params.set("to", to);
      }
      setRefreshing(true);
      void fetch(`/api/admin/analytics?${params}`).then(async (response) => {
        const body = (await response.json().catch(() => null)) as AdminAnalytics | { message?: string } | null;
        if (stopped) return;
        if (!response.ok || !body || !("users" in body)) {
          setMessage(body && "message" in body ? body.message || "Dashboard figures could not be refreshed." : "Dashboard figures could not be refreshed.");
          return;
        }
        setMessage("");
        setData(body);
      }).catch(() => undefined).finally(() => {
        if (!stopped) setRefreshing(false);
      });
    };
    load();
    const timer = window.setInterval(load, 8000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [range, from, to, tick]);

  const growth = useMemo(() => {
    if (growthWindow === "year") return { users: data.userGrowth.monthly, partners: data.partnerGrowth.monthly };
    const countDays = Number(growthWindow);
    return { users: data.userGrowth.daily.slice(-countDays), partners: data.partnerGrowth.daily.slice(-countDays) };
  }, [data.partnerGrowth, data.userGrowth, growthWindow]);

  const revenueBars = useMemo(() => {
    if (revenueWindow === "year") {
      const months = new Map<string, number>();
      for (const point of data.revenueDays) months.set(point.label.slice(0, 2), (months.get(point.label.slice(0, 2)) ?? 0) + point.value);
      return [...months.entries()].map(([label, value]) => ({ label, value }));
    }
    return data.revenueDays.slice(-Number(revenueWindow));
  }, [data.revenueDays, revenueWindow]);

  const selected = data.recentRequests.find((item) => item.id === openRequest) ?? null;
  const showFinance = permissions.length === 0 || hasPermission(permissions, ["payments.view", "payments.revenue"]);
  const showUsers = permissions.length === 0 || hasPermission(permissions, "users.view");
  const showPartners = permissions.length === 0 || hasPermission(permissions, "partners.view");
  const showPickups = permissions.length === 0 || hasPermission(permissions, "pickup.view");
  const visibleActions = actions.filter((item) => permissions.length === 0 || canPath(item.href, permissions));
  const userSpark = data.userGrowth.daily.slice(-12).map((item) => item.value);
  const partnerSpark = data.partnerGrowth.daily.slice(-12).map((item) => item.value);
  const revenueSpark = data.revenueDays.slice(-12).map((item) => item.value);
  const share = groupedShare(data.serviceShare);
  const badgeTotal = data.badges.reduce((sum, badge) => sum + badge.count, 0);

  return (
    <div className="grid w-full min-w-0 max-w-full gap-5 overflow-x-hidden">
      <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-muted">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Live · Last updated {clock(data.updatedAt)}
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button type="button" aria-label="Refresh dashboard" onClick={() => setTick((value) => value + 1)} className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <label className="relative min-w-0 max-w-full">
            <span className="sr-only">Dashboard date filter</span>
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <select value={range} onChange={(event) => setRange(event.target.value as AnalyticsRange)} className="min-h-10 w-[11.5rem] max-w-full rounded-full border border-border bg-surface pr-3 pl-9 text-sm font-semibold">
              {filters.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Welcome back! Here’s what’s happening on SettlingIn today.</p>
      </header>
      {!data.connected ? <p className="rounded-2xl border border-border bg-lavender px-4 py-3 text-sm leading-6">Account totals need an admin sign-in. Requests saved on this server are still shown on their desks.</p> : null}
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      {range === "custom" ? (
        <div className="flex flex-wrap gap-3">
          <label className="grid gap-1 text-sm font-medium">From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3" /></label>
          <label className="grid gap-1 text-sm font-medium">To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="min-h-11 rounded-xl border border-border bg-surface px-3" /></label>
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        {showUsers ? <KpiCard icon={<Users className="h-4 w-4" />} tone="bg-blue-50 text-blue-600" label="Total Users" value={count(data.users.total)} trend={data.users} note={`${count(data.users.value)} in this period`} spark={userSpark} color="#3b82f6" /> : null}
        {showUsers ? <KpiCard icon={<UserPlus className="h-4 w-4" />} tone="bg-emerald-50 text-emerald-600" label="New Users" value={count(data.newUsers.today)} trend={data.users} note={`Today: ${count(data.newUsers.today)} | This Week: ${count(data.newUsers.week)}`} spark={data.newUsers.trend.map((item) => item.value)} color="#10b981" /> : null}
        {showUsers ? <KpiCard icon={<span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />} tone="bg-emerald-50 text-emerald-600" label="Active Users" value={count(data.activeUsers)} note="Currently Online" spark={userSpark} color="#10b981" /> : null}
        {showPartners ? <KpiCard icon={<Users className="h-4 w-4" />} tone="bg-violet-50 text-violet-600" label="Total Partners" value={count(data.partners.approved)} trend={data.partners.change} note={`Pending: ${count(data.partners.pending)}`} spark={partnerSpark} color="#8b5cf6" /> : null}
        {showPartners ? <KpiCard icon={<span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />} tone="bg-emerald-50 text-emerald-600" label="Active Partners" value={count(data.activePartners)} note="Online Now" spark={partnerSpark} color="#10b981" /> : null}
        {showFinance ? <KpiCard icon={<Wallet className="h-4 w-4" />} tone="bg-orange-50 text-orange-600" label="Pending Amount" value={money(data.pendingAmount.pence)} trend={data.pendingAmount.change} note={`${count(data.pendingAmount.count)} Transactions`} spark={revenueSpark} color="#f59e0b" /> : null}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">User Growth</h2>
            <WindowSwitch value={growthWindow} onChange={setGrowthWindow} />
          </div>
          <div className="mt-3 flex gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-600" />Users</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-500" />Partners</span>
          </div>
          <div className="mt-2"><DualLine users={growth.users} partners={growth.partners} /></div>
        </article>
        <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <h2 className="font-semibold">Service Distribution</h2>
          <div className="mt-4"><Donut series={share} /></div>
        </article>
        {showFinance ? <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Revenue Overview</h2>
            <WindowSwitch value={revenueWindow} onChange={setRevenueWindow} />
          </div>
          <div className="mt-2"><RevenueBars series={revenueBars} /></div>
        </article> : null}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        {showFinance ? <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <h2 className="font-semibold">Financial Overview</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <FinanceStat label="Total Revenue" value={money(data.finance.revenue)} trend={data.revenue.change} spark={revenueSpark} color="#3b82f6" />
            <FinanceStat label="Profit" value={exactMoney(data.finance.profit ?? 0)} trend={data.revenue.change} spark={revenueSpark} color="#7c3aed" />
            <FinanceStat label="Pending Amount" value={money(data.finance.pending)} trend={data.pendingAmount.change} spark={revenueSpark} color="#f59e0b" />
            <FinanceStat label="Paid to Partners" value={money(data.finance.paid)} trend={data.revenue.change} spark={revenueSpark} color="#10b981" />
            <FinanceStat label="Refunds" value={money(data.finance.refunds)} trend={{ value: data.finance.refunds, previous: data.finance.refunds, change: 0, direction: "flat" }} spark={revenueSpark} color="#ef4444" />
          </div>
          <p className="mt-4 break-words text-xs leading-5 text-muted">Platform commission {exactMoney(data.finance.commission ?? 0)} · Pending driver payouts {exactMoney(data.finance.outstanding)} · Completed trips {data.finance.completedTrips ?? 0} · Average booking value {money(data.finance.average)} · Today {money(data.revenue.today)} · This week {money(data.revenue.week)} · This month {money(data.revenue.month)} · Lifetime {money(data.revenue.lifetime)}</p>
        </article> : null}
        {showPickups ? <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Airport Pickup Requests</h2>
            <Link href="/admin/pickups" className="text-sm font-semibold text-primary">View All →</Link>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6 xl:grid-cols-3">
            <PickupStat icon={<Clock3 className="h-4 w-4" />} tone="text-blue-600" label="Total" value={data.pickups.total} />
            <PickupStat icon={<Clock3 className="h-4 w-4" />} tone="text-orange-500" label="Waiting" value={data.pickups.waiting} />
            <PickupStat icon={<UserRound className="h-4 w-4" />} tone="text-violet-600" label="Assigned" value={data.pickups.assigned} />
            <PickupStat icon={<Plane className="h-4 w-4" />} tone="text-emerald-600" label="In Progress" value={data.pickups.progress} />
            <PickupStat icon={<CheckCircle2 className="h-4 w-4" />} tone="text-emerald-600" label="Completed" value={data.pickups.completed} />
            <PickupStat icon={<XCircle className="h-4 w-4" />} tone="text-rose-500" label="Cancelled" value={data.pickups.cancelled} />
          </div>
          <p className="mt-4 break-words text-xs leading-5 text-muted">Service requests {count(data.services.total)} · Open {count(data.services.open)} · Assigned {count(data.services.assigned)} · Completed {count(data.services.completed)}</p>
        </article> : null}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Recent Activities</h2>
            <Link href="/admin/notifications" className="text-sm font-semibold text-primary">View All →</Link>
          </div>
          <ul className="mt-4 grid gap-3">
            {data.activities.length === 0 ? <li className="text-sm text-muted">No recent activity yet.</li> : data.activities.slice(0, 5).map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="grid gap-1">
                  <span className="block break-words text-sm font-semibold leading-5">{item.title}{item.detail ? ` – ${item.detail}` : ""}</span>
                  <span className="text-xs text-muted">{ago(item.at)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </article>
        <article className="min-w-0 rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Recent Service Requests</h2>
            <Link href="/admin/pickups" className="text-sm font-semibold text-primary">View All →</Link>
          </div>
          <ul className="mt-4 grid gap-3">
            {data.recentRequests.length === 0 ? <li className="text-sm text-muted">No service requests yet.</li> : data.recentRequests.slice(0, 5).map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setOpenRequest(item.id)} className="grid w-full gap-1 text-left">
                  <span className="block break-words text-sm font-semibold leading-5">{item.service} – {item.summary || item.name}</span>
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words text-xs text-muted">{item.name}</span>
                    <span className="grid shrink-0 justify-items-end gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${statusTone(item.status)}`}>{item.status}</span>
                      <span className="text-xs text-muted">{ago(item.date)}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </article>
        <article className="rounded-3xl border border-border bg-surface p-5 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
          <h2 className="font-semibold">Quick Actions</h2>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {visibleActions.map((item) => (
              <Link key={item.href} href={item.href} className="grid justify-items-center gap-2 rounded-2xl border border-border px-2 py-3 text-center hover:border-primary">
                <span className={`grid h-10 w-10 place-items-center rounded-2xl ${item.tone}`}><item.icon className="h-4 w-4" /></span>
                <span className="break-words text-xs font-semibold leading-4">{item.label}</span>
              </Link>
            ))}
          </div>
        </article>
      </section>

      <section className="rounded-3xl border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Notifications</h2>
          <span className="text-xs font-semibold text-muted">{badgeTotal} waiting</span>
        </div>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {data.badges.map((badge) => (
            <li key={badge.label}>
              <Link href={badge.href} className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-card px-3 text-sm font-semibold">
                <span>{badge.label}</span>
                <span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold ${badge.count > 0 ? "bg-red-600 text-white" : "bg-surface text-muted"}`}>{badge.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-semibold">Request desks</h2>
        <p className="mt-1 text-sm text-muted">Each request type opens in its own desk.</p>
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

function KpiCard({ icon, tone, label, value, trend, note, spark, color }: { icon: React.ReactNode; tone: string; label: string; value: string; trend?: Trend; note: string; spark: number[]; color: string }) {
  return (
    <article className="min-w-0 rounded-3xl border border-border bg-surface p-4 shadow-[0_10px_30px_-24px_rgba(16,35,58,0.45)]">
      <div className="flex items-center gap-2">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${tone}`}>{icon}</span>
        <p className="break-words text-sm font-semibold leading-5">{label}</p>
      </div>
      <p className="mt-3 break-words text-[1.7rem] font-semibold tracking-[-0.04em]">{value}</p>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs leading-5 text-muted">
        {trend ? <Change trend={trend} /> : null}
        <span className="break-words">{note}</span>
      </div>
      <Spark series={spark} color={color} />
    </article>
  );
}

function FinanceStat({ label, value, trend, spark, color }: { label: string; value: string; trend: Trend; spark: number[]; color: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-[-0.04em]">{value}</p>
      <Change trend={trend} />
      <Spark series={spark} color={color} />
    </div>
  );
}

function PickupStat({ icon, tone, label, value }: { icon: React.ReactNode; tone: string; label: string; value: number }) {
  return (
    <div>
      <p className={`inline-flex items-center gap-1 text-xs font-semibold ${tone}`}>{icon}{label}</p>
      <p className="mt-1 text-xl font-semibold">{count(value)}</p>
    </div>
  );
}

function WindowSwitch({ value, onChange }: { value: "7" | "30" | "90" | "year"; onChange: (value: "7" | "30" | "90" | "year") => void }) {
  return (
    <div className="flex rounded-full bg-card p-1">
      {([["7", "7D"], ["30", "30D"], ["90", "90D"], ["year", "1Y"]] as const).map(([id, label]) => (
        <button key={id} type="button" onClick={() => onChange(id)} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${value === id ? "bg-primary text-primary-foreground" : "text-muted"}`}>{label}</button>
      ))}
    </div>
  );
}
