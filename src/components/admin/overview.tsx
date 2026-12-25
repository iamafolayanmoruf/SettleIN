import Link from "next/link";
import { money, type AdminOverviewData } from "@/lib/admin/snapshot";
import { Bars, Panel, Stat } from "./ui";

export function AdminOverview({ overview }: { overview: AdminOverviewData }) {
  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Live counts from accounts, requests, and paid airport pickups. New requests also appear under Alerts.</p>
      </header>
      {!overview.connected ? <p className="rounded-2xl border border-border bg-lavender px-4 py-3 text-sm leading-6">Account totals need an admin sign-in. Requests saved on this server are still shown on their desks.</p> : null}
      <section>
        <h2 className="text-lg font-semibold">Request desks</h2>
        <p className="mt-1 text-sm text-muted">Each request type opens in its own desk. Counts are every request of that type.</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[
            { href: "/admin/accommodation", label: "Accommodation", value: overview.services.find((item) => item.label === "Homes")?.value ?? 0 },
            { href: "/admin/pickups", label: "Airport pickup", value: overview.services.find((item) => item.label === "Pickups")?.value ?? 0 },
            { href: "/admin/jobs", label: "Job support", value: overview.services.find((item) => item.label === "Jobs")?.value ?? 0 },
            { href: "/admin/driving", label: "Driver lessons", value: overview.services.find((item) => item.label === "Lessons")?.value ?? 0 },
            { href: "/admin/assistance", label: "Personal assistant", value: overview.services.find((item) => item.label === "Assist")?.value ?? 0 },
            { href: "/admin/removals", label: "Removals", value: overview.services.find((item) => item.label === "Removals")?.value ?? 0 },
            { href: "/admin/translation", label: "Document Translation Requests", value: overview.services.find((item) => item.label === "Translation")?.value ?? 0 },
            { href: "/admin/cleaning", label: "Cleaner Requests", value: overview.services.find((item) => item.label === "Cleaning")?.value ?? 0 },
            { href: "/admin/remote-it-support", label: "Remote IT Support & Device Assistance", value: overview.services.find((item) => item.label === "Remote IT support")?.value ?? 0 },
            { href: "/admin/sponsorship-update", label: "Sponsorship Update", value: overview.services.find((item) => item.label === "Remote software")?.value ?? 0 },
            { href: "/admin/career-transition", label: "Career Transition Support", value: overview.services.find((item) => item.label === "Career transition")?.value ?? 0 },
            { href: "/admin/skills", label: "Skills Development", value: overview.services.find((item) => item.label === "Skills")?.value ?? 0 },
            { href: "/admin/cv", label: "UK CV Assistant", value: 0 },
          ].map((lane) => (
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total users" value={String(overview.users)} hint={overview.connected ? "Individual accounts" : "Sign in as the admin"} />
        <Stat label="Active users" value={String(overview.activeUsers)} />
        <Stat label="Total partners" value={String(overview.partners)} hint={overview.partners === 0 ? "No partner has signed up yet" : "Partner accounts"} />
        <Stat label="Verified partners" value={String(overview.verifiedPartners)} hint="Verification complete" />
        <Stat label="Under review" value={String(overview.pendingPartners)} />
        <Stat label="Total bookings" value={String(overview.requests)} hint="Every request sent to the team" />
        <Stat label="Open requests" value={String(overview.openRequests)} />
        <Stat label="Completed requests" value={String(overview.completedRequests)} />
        <Stat label="Revenue" value={money(overview.revenuePence)} hint="Paid airport pickups only" />
        <Stat label="Monthly revenue" value={money(overview.monthRevenuePence)} hint="Paid this calendar month" />
        <Stat label="New users this month" value={String(overview.newUsers)} />
        <Stat label="New partners this month" value={String(overview.newPartners)} />
        <Stat label="AI conversations today" value={String(overview.aiToday)} />
        <Stat label="Customer satisfaction" value="—" hint="No review scores have been collected" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="User growth"><Bars series={overview.userGrowth} /></Panel>
        <Panel title="Partner growth"><Bars series={overview.partnerGrowth} /></Panel>
        <Panel title="Revenue trend"><Bars series={overview.revenueTrend} /></Panel>
        <Panel title="Booking trend"><Bars series={overview.requestTrend} /></Panel>
        <Panel title="Top requested services"><Bars series={overview.services} /></Panel>
        <Panel title="Most active places">
          {overview.cities.length === 0 ? <p className="text-sm text-muted">No city has a request yet.</p> : <Bars series={overview.cities} />}
        </Panel>
        <Panel title="Daily AI usage"><Bars series={overview.aiTrend} /></Panel>
        <Panel title="Customer retention" action={<Link href="/admin/analytics" className="text-sm font-semibold text-primary">Analytics</Link>}>
          <p className="text-sm leading-6 text-muted">Retention needs a second visit from the same account. There is not enough return-visit history to draw that chart yet.</p>
        </Panel>
      </div>
    </div>
  );
}
