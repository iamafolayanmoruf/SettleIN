import Link from "next/link";
import { inMonth, money, monthSeries, type AdminSnapshot } from "@/lib/admin/snapshot";
import { RequestDesk } from "./request-desk";
import { Bars, Panel, Stat } from "./ui";

export function AdminOverview({ snapshot }: { snapshot: AdminSnapshot }) {
  const users = snapshot.users.filter((user) => user.accountType === "individual");
  const partnerAccounts = snapshot.users.filter((user) => user.accountType === "partner");
  const paid = snapshot.pickups.filter((pickup) => pickup.paidAt);
  const revenue = paid.reduce((sum, pickup) => sum + pickup.totalPence, 0);
  const monthRevenue = paid.filter((pickup) => inMonth(pickup.paidAt || "")).reduce((sum, pickup) => sum + pickup.totalPence, 0);
  const queued = snapshot.serviceRequests.length;
  const open = queued > 0
    ? snapshot.serviceRequests.filter((item) => item.status !== "completed").length
    : snapshot.accommodation.filter((item) => item.status !== "completed").length + snapshot.pickups.filter((item) => item.status !== "completed" && item.status !== "cancelled").length + snapshot.assistance.length;
  const completed = snapshot.pickups.filter((item) => item.status === "completed").length + snapshot.accommodation.filter((item) => item.status === "completed").length;
  const today = new Date().toISOString().slice(0, 10);
  const aiToday = snapshot.threads.filter((thread) => thread.updatedAt.slice(0, 10) === today).length;
  const cities = new Map<string, number>();
  for (const request of snapshot.accommodation) cities.set(request.city, (cities.get(request.city) ?? 0) + 1);
  for (const job of snapshot.jobs) cities.set(job.city, (cities.get(job.city) ?? 0) + 1);
  for (const pickup of snapshot.pickups) cities.set(pickup.destination, (cities.get(pickup.destination) ?? 0) + 1);
  const topCities = [...cities.entries()].filter(([city]) => city).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const countKind = (kind: string, fallback: number) => {
    const matched = snapshot.serviceRequests.filter((item) => item.kind === kind).length;
    return matched || fallback;
  };
  const services = [
    { label: "Homes", value: countKind("accommodation", snapshot.accommodation.length) },
    { label: "Jobs", value: countKind("job", snapshot.jobs.length) },
    { label: "Pickups", value: countKind("pickup", snapshot.pickups.length) },
    { label: "Assist", value: countKind("assistance", snapshot.assistance.length) },
    { label: "Lessons", value: 0 },
  ];

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Live counts from accounts, requests, and paid airport pickups. Empty cards stay empty until that record exists.</p>
      </header>
      {!snapshot.accountsConnected ? <p className="rounded-2xl border border-border bg-lavender px-4 py-3 text-sm leading-6">Account totals need the Supabase service role on the server. Requests saved on this server are still shown.</p> : null}
      <RequestDesk title="Customer requests" initial={snapshot.serviceRequests} hint={snapshot.serviceRequestMessage} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total users" value={String(users.length)} hint={snapshot.accountsConnected ? "Individual accounts" : "Service role not connected"} />
        <Stat label="Active users" value={String(users.filter((user) => user.status === "active").length)} />
        <Stat label="Total partners" value={String(partnerAccounts.length + snapshot.directoryPartners.length)} hint={`${partnerAccounts.length} accounts, ${snapshot.directoryPartners.length} directory records`} />
        <Stat label="Verified partners" value={String(partnerAccounts.filter((user) => user.verification === "approved").length)} hint="Verification complete" />
        <Stat label="Under review" value={String(partnerAccounts.filter((user) => user.verification === "pending").length)} />
        <Stat label="Total bookings" value={String(Math.max(queued, snapshot.pickups.length + snapshot.accommodation.length + snapshot.jobs.length + snapshot.assistance.length))} hint="Pickups, homes, jobs, and assistance" />
        <Stat label="Open requests" value={String(open)} />
        <Stat label="Completed requests" value={String(completed)} />
        <Stat label="Revenue" value={money(revenue)} hint="Paid airport pickups only" />
        <Stat label="Monthly revenue" value={money(monthRevenue)} hint="Paid this calendar month" />
        <Stat label="New users this month" value={String(users.filter((user) => inMonth(user.registeredAt)).length)} />
        <Stat label="New partners this month" value={String(partnerAccounts.filter((user) => inMonth(user.registeredAt)).length)} />
        <Stat label="AI conversations today" value={String(aiToday)} hint={snapshot.accountsConnected ? "Threads updated today" : "Needs the service role"} />
        <Stat label="Customer satisfaction" value="—" hint="No review scores have been collected" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="User growth"><Bars series={monthSeries(users.map((user) => user.registeredAt))} /></Panel>
        <Panel title="Partner growth"><Bars series={monthSeries(partnerAccounts.map((user) => user.registeredAt))} /></Panel>
        <Panel title="Revenue trend"><Bars series={monthSeries(paid.map((pickup) => pickup.paidAt || "")).map((item, index) => ({ ...item, value: paidRevenue(paid, index) }))} /></Panel>
        <Panel title="Booking trend"><Bars series={monthSeries([...snapshot.pickups.map((item) => item.createdAt), ...snapshot.accommodation.map((item) => item.createdAt), ...snapshot.assistance.map((item) => item.createdAt)])} /></Panel>
        <Panel title="Top requested services"><Bars series={services} /></Panel>
        <Panel title="Most active places">
          {topCities.length === 0 ? <p className="text-sm text-muted">No city has a request yet.</p> : <Bars series={topCities.map(([label, value]) => ({ label: label.slice(0, 3), value }))} />}
        </Panel>
        <Panel title="Daily AI usage"><Bars series={monthSeries(snapshot.threads.map((thread) => thread.updatedAt))} /></Panel>
        <Panel title="Customer retention" action={<Link href="/admin/analytics" className="text-sm font-semibold text-primary">Analytics</Link>}>
          <p className="text-sm leading-6 text-muted">Retention needs a second visit from the same account. There is not enough return-visit history to draw that chart yet.</p>
        </Panel>
      </div>
    </div>
  );
}

function paidRevenue(pickups: AdminSnapshot["pickups"], indexFromEnd: number) {
  const now = new Date();
  const target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - indexFromEnd), 1)).toISOString().slice(0, 7);
  return pickups.filter((pickup) => (pickup.paidAt || "").slice(0, 7) === target).reduce((sum, pickup) => sum + Math.round(pickup.totalPence / 100), 0);
}
