import Link from "next/link";
import { services } from "@/content/site";
import type { AuditEntry } from "@/lib/admin/audit";
import type { AdminSettings } from "@/lib/admin/settings";
import { inMonth, money, monthSeries, type AdminSnapshot } from "@/lib/admin/snapshot";
import { Bars, DataTable, Empty, Panel, Stat } from "./ui";
import { AdminDesk } from "./desk";
import { SettingsForm } from "./settings-form";
import { UserActions } from "./user-actions";

export function AdminSection({
  section,
  snapshot,
  audit,
  settings,
  query = "",
  superAdmin = false,
}: {
  section: string;
  snapshot: AdminSnapshot;
  audit: AuditEntry[];
  settings: AdminSettings;
  query?: string;
  superAdmin?: boolean;
}) {
  const q = query.trim().toLowerCase();
  if (section === "users") return <Users snapshot={snapshot} />;
  if (section === "partners") return <Partners snapshot={snapshot} />;
  if (section === "verification") return <Verification snapshot={snapshot} />;
  if (section === "bookings") return <Bookings snapshot={snapshot} />;
  if (section === "jobs") return <Jobs snapshot={snapshot} />;
  if (section === "driving") return <Page title="Driving lessons" body="No driving lesson requests have been submitted. When a member books a lesson, it will appear here for assignment." />;
  if (section === "assistance") return <Assistance snapshot={snapshot} />;
  if (section === "services") return <Services />;
  if (section === "guides") return <Guides snapshot={snapshot} />;
  if (section === "assistant") return <Assistant snapshot={snapshot} settings={settings} />;
  if (section === "messages") return <AdminDesk view="messages" superAdmin={superAdmin} />;
  if (section === "notifications") return <AdminDesk view="notifications" superAdmin={superAdmin} />;
  if (section === "reviews") return <Page title="Reviews" body="No reviews have been submitted. Approve, hide, delete, and reply will appear on each review when members leave one. Nothing is invented here." />;
  if (section === "payments") return <Payments snapshot={snapshot} settings={settings} />;
  if (section === "analytics") return <Analytics snapshot={snapshot} />;
  if (section === "reports") return <AdminDesk view="reports" superAdmin={superAdmin} />;
  if (section === "support") return <AdminDesk view="support" superAdmin={superAdmin} />;
  if (section === "settings") return <SettingsForm settings={settings} />;
  if (section === "roles") return <AdminDesk view="roles" superAdmin={superAdmin} />;
  if (section === "audit") return <AdminDesk view="audit" superAdmin={superAdmin} />;
  if (section === "profile") return <AdminDesk view="profile" superAdmin={superAdmin} />;
  if (section === "search") return <Search snapshot={snapshot} query={q} />;
  return <Page title="Not found" body="That admin section does not exist." />;
}

function Page({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">{title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{body}</p>
    </div>
  );
}

function Users({ snapshot }: { snapshot: AdminSnapshot }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Users</h1>
      {!snapshot.accountsConnected ? <p className="text-sm leading-6 text-muted">Connect the Supabase service role to list, suspend, or delete accounts. The dashboard will not invent members.</p> : null}
      <Panel title="Accounts">
        {snapshot.users.length === 0 ? <Empty>No accounts are available to this server.</Empty> : (
          <DataTable
            columns={["Name", "Email", "Phone", "Registered", "Last login", "Status", "Actions"]}
            rows={snapshot.users.map((user) => [
              user.name,
              user.email || "—",
              user.phone || "—",
              short(user.registeredAt),
              short(user.lastLogin),
              `${user.verified ? "Email confirmed" : "Unconfirmed"} · ${user.status}`,
              <UserActions key={user.id} user={user} />,
            ])}
          />
        )}
      </Panel>
    </div>
  );
}

function Partners({ snapshot }: { snapshot: AdminSnapshot }) {
  const accounts = snapshot.users.filter((user) => user.accountType === "partner");
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Partners</h1>
      <Panel title="Partner accounts">
        {accounts.length === 0 ? <Empty>No partner accounts yet.</Empty> : (
          <DataTable
            columns={["Name", "Email", "Role", "Verification", "Status"]}
            rows={accounts.map((user) => [user.name, user.email, user.partnerRole || "—", user.verification, user.status])}
          />
        )}
      </Panel>
      <Panel title="Directory records">
        <p className="mb-3 text-sm leading-6 text-muted">These names are the matching directory used for accommodation requests. They are not verified businesses and they have no earnings on file.</p>
        <DataTable columns={["Name", "Category", "Cities"]} rows={snapshot.directoryPartners.map((partner) => [partner.name, partner.kind, partner.cities.join(", ") || "Any city"])} />
      </Panel>
    </div>
  );
}

function Verification({ snapshot }: { snapshot: AdminSnapshot }) {
  const pending = snapshot.users.filter((user) => user.accountType === "partner" && user.verification === "pending");
  return (
    <Page title="Partner verification" body={pending.length ? `${pending.length} applications are waiting.` : "No partner has uploaded identity, licence, vehicle, DBS, insurance, or right-to-work documents. Approve and reject stay disabled until an application arrives, and every decision is written to the audit log."} />
  );
}

function Bookings({ snapshot }: { snapshot: AdminSnapshot }) {
  const rows = [
    ...snapshot.pickups.map((item) => [item.reference || item.id, item.passenger, "Airport pickup", item.arrival, item.destination, item.status, money(item.totalPence)]),
    ...snapshot.accommodation.map((item) => [item.id, item.fullName, "Accommodation", item.moveInDate, item.city, item.status, "—"]),
    ...snapshot.jobs.map((item) => [item.id, item.userId.slice(0, 8), "Job support", short(item.createdAt), item.city, "submitted", "—"]),
    ...snapshot.assistance.map((item) => [item.id.slice(0, 8), item.email, "Personal assistance", item.date || short(item.createdAt), item.city, "submitted", "—"]),
  ];
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Bookings</h1>
      <Panel title="Every request">
        {rows.length === 0 ? <Empty>No bookings yet.</Empty> : <DataTable columns={["Reference", "Customer", "Service", "Date", "Place", "Status", "Price"]} rows={rows} />}
      </Panel>
    </div>
  );
}

function Jobs({ snapshot }: { snapshot: AdminSnapshot }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Job requests</h1>
      <Panel title="Searches">
        {snapshot.jobs.length === 0 ? <Empty>No job requests are stored on the server yet.</Empty> : (
          <DataTable columns={["City", "Area", "Postcode", "Work", "Experience", "Right to work"]} rows={snapshot.jobs.map((job) => [job.city, job.area, job.postcode || "—", job.jobTypes.join(", "), job.experience, job.rightToWork])} />
        )}
      </Panel>
    </div>
  );
}

function Assistance({ snapshot }: { snapshot: AdminSnapshot }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Personal assistance</h1>
      <Panel title="Requests">
        {snapshot.assistance.length === 0 ? <Empty>No personal assistance requests yet.</Empty> : (
          <DataTable columns={["Email", "City", "Task", "Date", "Notes"]} rows={snapshot.assistance.map((item) => [item.email, item.city, item.task, item.date || "—", item.notes || "—"])} />
        )}
      </Panel>
    </div>
  );
}

function Services() {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Services</h1>
      <Panel title="Catalogue">
        <DataTable columns={["Service", "Group"]} rows={services.map((service) => [service.title, service.group])} />
      </Panel>
    </div>
  );
}

function Guides({ snapshot }: { snapshot: AdminSnapshot }) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Guides</h1>
        <Link href="/admin/knowledge" className="text-sm font-semibold text-primary">Open the editor</Link>
      </div>
      <Panel title="Articles">
        <DataTable columns={["Title", "Category", "State", "Updated"]} rows={snapshot.guides.map((guide) => [guide.title, guide.category, `${guide.published ? "Published" : "Draft"}${guide.featured ? " · Featured" : ""}`, guide.updated])} />
      </Panel>
    </div>
  );
}

function Assistant({ snapshot, settings }: { snapshot: AdminSnapshot; settings: AdminSettings }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">SettlingAI</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Status" value={settings.aiEnabled ? "On" : "Off"} hint="Change this in Settings" />
        <Stat label="Threads" value={String(snapshot.threads.length)} />
        <Stat label="Unanswered" value="—" hint="The assistant does not keep a separate unanswered queue" />
      </div>
      <Panel title="Recent conversations">
        <p className="mb-3 text-sm leading-6 text-muted">Titles and message counts only. Full transcripts stay with the member.</p>
        {snapshot.threads.length === 0 ? <Empty>No conversations are available.</Empty> : <DataTable columns={["Title", "Messages", "Updated"]} rows={snapshot.threads.map((thread) => [thread.title, String(thread.messages), short(thread.updatedAt)])} />}
      </Panel>
    </div>
  );
}

function Notifications({ snapshot }: { snapshot: AdminSnapshot }) {
  const items = [
    ...snapshot.users.slice(0, 5).map((user) => `New account: ${user.name}`),
    ...snapshot.accommodation.slice(0, 5).map((item) => `Accommodation request ${item.id} in ${item.city}`),
    ...snapshot.pickups.slice(0, 5).map((item) => `Airport pickup ${item.reference || item.id}`),
  ];
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Notifications</h1>
      <Panel title="Latest records">
        {items.length === 0 ? <Empty>Nothing new to review.</Empty> : <ul className="grid gap-2 text-sm">{items.map((item) => <li key={item}>{item}</li>)}</ul>}
      </Panel>
    </div>
  );
}

function Payments({ snapshot, settings }: { snapshot: AdminSnapshot; settings: AdminSettings }) {
  const paid = snapshot.pickups.filter((pickup) => pickup.paidAt);
  const total = paid.reduce((sum, pickup) => sum + pickup.totalPence, 0);
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Payments</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Platform revenue" value={money(total)} hint="Paid pickups" />
        <Stat label="Pending" value={money(snapshot.pickups.filter((item) => item.status === "awaiting_payment").reduce((sum, item) => sum + item.totalPence, 0))} />
        <Stat label="Commission rate" value={`${settings.commissionPercent}%`} hint="Recorded in settings. Not deducted automatically." />
      </div>
      <Panel title="Paid pickups">
        {paid.length === 0 ? <Empty>No completed payments.</Empty> : <DataTable columns={["Reference", "Passenger", "Paid", "Amount"]} rows={paid.map((item) => [item.reference, item.passenger, short(item.paidAt || ""), money(item.totalPence)])} />}
      </Panel>
    </div>
  );
}

function Analytics({ snapshot }: { snapshot: AdminSnapshot }) {
  const users = snapshot.users.filter((user) => user.accountType === "individual");
  const active = users.filter((user) => inMonth(user.lastLogin)).length;
  const bookings = snapshot.pickups.length + snapshot.accommodation.length + snapshot.jobs.length + snapshot.assistance.length;
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Analytics</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Monthly active users" value={String(active)} hint="Signed in this month" />
        <Stat label="Bookings" value={String(bookings)} />
        <Stat label="Average pickup value" value={snapshot.pickups.length ? money(Math.round(snapshot.pickups.reduce((sum, item) => sum + item.totalPence, 0) / snapshot.pickups.length)) : "—"} />
      </div>
      <Panel title="Bookings by month"><Bars series={monthSeries([...snapshot.pickups.map((item) => item.createdAt), ...snapshot.accommodation.map((item) => item.createdAt)])} /></Panel>
    </div>
  );
}

function Reports() {
  const kinds = [
    ["users", "Users"],
    ["partners", "Partners"],
    ["bookings", "Bookings"],
    ["pickups", "Airport pickups"],
    ["guides", "Guides"],
  ] as const;
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Reports</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">Each report downloads the rows this server can see, as CSV. Excel opens that file. Use the browser print dialog on the report page if you need a PDF.</p>
      <ul className="grid gap-2">
        {kinds.map(([kind, label]) => (
          <li key={kind}><a className="text-sm font-semibold text-primary" href={`/api/admin/reports?type=${kind}`}>{label} CSV</a></li>
        ))}
      </ul>
    </div>
  );
}

function Roles() {
  const roles = ["Super admin", "Operations manager", "Support staff", "Finance manager", "Content manager", "Marketing manager"];
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Roles and permissions</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">The live role is Super admin, granted by the access key. The other roles are reserved names. They do not sign in until each person has their own admin account.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {roles.map((role) => (
          <li key={role} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-semibold">{role}{role === "Super admin" ? " · active" : " · not assigned"}</li>
        ))}
      </ul>
    </div>
  );
}

function Audit({ audit }: { audit: AuditEntry[] }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Audit logs</h1>
      <Panel title="Recent actions">
        {audit.length === 0 ? <Empty>No admin actions have been recorded yet. Signing in and account changes are written here.</Empty> : (
          <DataTable columns={["When", "Admin", "Action", "Target", "IP", "Status"]} rows={audit.slice(0, 100).map((entry) => [short(entry.at), entry.admin, entry.action, entry.target, entry.ip, entry.status])} />
        )}
      </Panel>
    </div>
  );
}

function Search({ snapshot, query }: { snapshot: AdminSnapshot; query: string }) {
  const users = snapshot.users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query));
  const guides = snapshot.guides.filter((guide) => guide.title.toLowerCase().includes(query));
  const pickups = snapshot.pickups.filter((item) => `${item.passenger} ${item.reference} ${item.destination}`.toLowerCase().includes(query));
  const homes = snapshot.accommodation.filter((item) => `${item.fullName} ${item.city} ${item.id}`.toLowerCase().includes(query));
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Search</h1>
      {!query ? <p className="text-sm text-muted">Type a name, email, guide, or booking reference.</p> : null}
      <Panel title="Users">{users.length === 0 ? <Empty>No matching users.</Empty> : <DataTable columns={["Name", "Email"]} rows={users.map((user) => [user.name, user.email])} />}</Panel>
      <Panel title="Guides">{guides.length === 0 ? <Empty>No matching guides.</Empty> : <DataTable columns={["Title"]} rows={guides.map((guide) => [guide.title])} />}</Panel>
      <Panel title="Pickups">{pickups.length === 0 ? <Empty>No matching pickups.</Empty> : <DataTable columns={["Reference", "Passenger"]} rows={pickups.map((item) => [item.reference, item.passenger])} />}</Panel>
      <Panel title="Accommodation">{homes.length === 0 ? <Empty>No matching accommodation requests.</Empty> : <DataTable columns={["Reference", "Name", "City"]} rows={homes.map((item) => [item.id, item.fullName, item.city])} />}</Panel>
    </div>
  );
}

function short(iso: string) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(date);
}
