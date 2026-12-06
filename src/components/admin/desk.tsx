"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { DeskData } from "@/lib/admin/desk";
import { grantsFor, permissionLabels, roles, type Permission } from "@/lib/admin/rbac";
import { AdminRoleSelect } from "./role-select";
import { adminWhen } from "@/lib/admin/format";
import { DataTable, Empty, Panel } from "./ui";

const field = "min-h-11 w-full rounded-2xl border border-border bg-background px-3 text-sm font-normal";

export function AdminDesk({ view, superAdmin }: { view: "messages" | "reports" | "support" | "roles" | "notifications" | "profile" | "audit"; superAdmin: boolean }) {
  const [desk, setDesk] = useState<DeskData | null>(null);
  const [message, setMessage] = useState("");

  async function reload() {
    const response = await fetch("/api/admin/desk");
    const body = await response.json();
    if (response.ok) setDesk(body.desk as DeskData);
    else setMessage(body.message || "The desk could not be loaded.");
  }

  useEffect(() => {
    void reload();
  }, []);

  async function run(payload: Record<string, unknown>) {
    setMessage("");
    const response = await fetch("/api/admin/desk", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const body = await response.json();
    setMessage(body.message || "Saved.");
    if (response.ok) await reload();
  }

  if (!desk) return <p className="text-sm text-muted">{message || "Loading the desk."}</p>;

  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      {view === "notifications" ? <Notifications desk={desk} onRead={() => void run({ action: "read" })} /> : null}
      {view === "messages" ? <Broadcasts desk={desk} onSend={(payload) => void run(payload)} /> : null}
      {view === "reports" ? <Reports desk={desk} onSave={(payload) => void run(payload)} /> : null}
      {view === "support" ? <Support desk={desk} onSave={(payload) => void run(payload)} /> : null}
      {view === "roles" ? <Staff desk={desk} superAdmin={superAdmin} onSave={(payload) => void run(payload)} /> : null}
      {view === "profile" ? <Profile desk={desk} /> : null}
      {view === "audit" ? <AuditLog desk={desk} superAdmin={superAdmin} onArchive={(id) => void run({ action: "archive-audit", id })} /> : null}
    </div>
  );
}

function Notifications({ desk, onRead }: { desk: DeskData; onRead: () => void }) {
  const [kind, setKind] = useState("all");
  const rows = desk.notifications.filter((item) => kind === "all" || item.kind === kind);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Notifications</h1>
        <button type="button" onClick={onRead} className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold">Mark read</button>
      </div>
      <select className={`${field} max-w-xs`} value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Filter notifications">
        {["all", "accommodation", "pickup", "support", "report", "account", "broadcast"].map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      <Panel title="Live queue">
        {rows.length === 0 ? <Empty>No notifications yet. New accommodation requests, pickups, tickets, and reports appear here.</Empty> : (
          <ul className="grid gap-2">
            {rows.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border px-3 py-2 text-sm">
                <Link href={item.href} className="font-semibold text-primary">{item.title}</Link>
                <p className="text-muted">{item.body}</p>
                <p className="text-xs text-muted">{adminWhen(item.createdAt)} · {item.read ? "Read" : "New"}</p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function Broadcasts({ desk, onSend }: { desk: DeskData; onSend: (payload: Record<string, unknown>) => void }) {
  const [audience, setAudience] = useState("users");
  const [filter, setFilter] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Messages</h1>
      <form className="grid gap-3 rounded-2xl border border-border bg-surface p-4" onSubmit={(event) => { event.preventDefault(); onSend({ action: "broadcast", audience, filter, subject, message, scheduledFor }); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">Audience
            <select className={field} value={audience} onChange={(event) => setAudience(event.target.value)}>
              <option value="users">All users</option>
              <option value="partners">All partners</option>
              <option value="admins">All admins</option>
              <option value="person">One email</option>
              <option value="category">Partner category</option>
              <option value="city">City</option>
              <option value="postcode">Postcode</option>
              <option value="country">Country code</option>
              <option value="group">Custom emails</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Filter
            <input className={field} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Email, city, postcode, or comma-separated emails" />
          </label>
        </div>
        <input className={field} value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" required />
        <textarea className={`${field} min-h-24 py-2`} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Message" required />
        <label className="grid gap-1 text-sm font-semibold">Send later
          <input className={field} type="datetime-local" value={scheduledFor} onChange={(event) => setScheduledFor(event.target.value)} />
        </label>
        <p className="text-sm leading-6 text-muted">Delivery is an in-app notice. Email and push are not connected, so sent means notices saved. Opens are not tracked.</p>
        <button type="submit" className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Send announcement</button>
      </form>
      <Panel title="Sent and scheduled">
        {desk.broadcasts.length === 0 ? <Empty>No announcements yet.</Empty> : (
          <DataTable columns={["When", "Audience", "Subject", "Sent", "Notices"]} rows={desk.broadcasts.map((item) => [adminWhen(item.sentAt || item.scheduledFor || item.createdAt), item.audience, item.subject, item.sentAt ? "Sent" : "Scheduled", String(item.sentCount)])} />
        )}
      </Panel>
    </div>
  );
}

function Reports({ desk, onSave }: { desk: DeskData; onSave: (payload: Record<string, unknown>) => void }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Reports</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">CSV downloads of accounts and bookings stay under the links below. Complaints filed by members appear in this list.</p>
      <ul className="flex flex-wrap gap-3 text-sm font-semibold">
        {["users", "partners", "bookings", "pickups", "guides"].map((kind) => <li key={kind}><a className="text-primary" href={`/api/admin/reports?type=${kind}`}>{kind} CSV</a></li>)}
      </ul>
      {desk.reports.length === 0 ? <Panel title="Complaints"><Empty>No reports have been filed.</Empty></Panel> : desk.reports.map((report) => (
        <ReportCard key={report.id} report={report} onSave={onSave} />
      ))}
    </div>
  );
}

function ReportCard({ report, onSave }: { report: DeskData["reports"][number]; onSave: (payload: Record<string, unknown>) => void }) {
  const [status, setStatus] = useState(report.status);
  const [priority, setPriority] = useState(report.priority);
  const [assignee, setAssignee] = useState(report.assignee);
  const [reply, setReply] = useState(report.reply);
  return (
    <form className="grid gap-3 rounded-2xl border border-border bg-surface p-4" onSubmit={(event) => { event.preventDefault(); onSave({ action: "report", id: report.id, status, priority, assignee, reply }); }}>
      <p className="text-sm font-semibold">{report.kind} · {report.reporterName || report.reporterEmail} reported {report.reportedName || "the platform"}</p>
      <p className="text-sm leading-6">{report.description}</p>
      <p className="text-xs text-muted">{adminWhen(report.createdAt)}{report.evidenceUrl ? ` · ${report.evidenceUrl}` : ""}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <select className={field} value={status} onChange={(event) => setStatus(event.target.value)}>
          {["new", "more-info", "escalated", "resolved", "closed", "reopened"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select className={field} value={priority} onChange={(event) => setPriority(event.target.value)}>
          {["low", "normal", "high"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <input className={field} value={assignee} onChange={(event) => setAssignee(event.target.value)} placeholder="Assigned admin" />
      </div>
      <textarea className={`${field} min-h-20 py-2`} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply" />
      <button type="submit" className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save report</button>
    </form>
  );
}

function Support({ desk, onSave }: { desk: DeskData; onSave: (payload: Record<string, unknown>) => void }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Support</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">Messages from the contact form are stored here. Live chat and a mailbox connection are not switched on.</p>
      {desk.tickets.length === 0 ? <Panel title="Tickets"><Empty>No support tickets yet.</Empty></Panel> : desk.tickets.map((ticket) => (
        <TicketCard key={ticket.id} ticket={ticket} onSave={onSave} />
      ))}
    </div>
  );
}

function TicketCard({ ticket, onSave }: { ticket: DeskData["tickets"][number]; onSave: (payload: Record<string, unknown>) => void }) {
  const [status, setStatus] = useState(ticket.status);
  const [priority, setPriority] = useState(ticket.priority);
  const [assignee, setAssignee] = useState(ticket.assignee);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [into, setInto] = useState("");
  const started = new Date(ticket.createdAt).getTime();
  const response = ticket.firstResponseAt ? Math.round((new Date(ticket.firstResponseAt).getTime() - started) / 60000) : null;
  const resolution = ticket.resolvedAt ? Math.round((new Date(ticket.resolvedAt).getTime() - started) / 60000) : null;
  return (
    <form className="grid gap-3 rounded-2xl border border-border bg-surface p-4" onSubmit={(event) => { event.preventDefault(); onSave({ action: "ticket", id: ticket.id, status, priority, assignee, reply, note }); setReply(""); setNote(""); }}>
      <p className="font-semibold">{ticket.topic} · {ticket.name}</p>
      <p className="text-sm text-muted">{ticket.email} · {adminWhen(ticket.createdAt)} · {response == null ? "No reply yet" : `First reply ${response} min`} · {resolution == null ? "Open" : `Resolved in ${resolution} min`}</p>
      <ul className="grid gap-2">
        {ticket.messages.map((item) => (
          <li key={item.id} className="rounded-2xl bg-card px-3 py-2 text-sm">
            <span className="font-semibold">{item.author}</span>{item.internal ? " · private note" : ""}
            <p className="mt-1">{item.body}</p>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 sm:grid-cols-3">
        <select className={field} value={status} onChange={(event) => setStatus(event.target.value)}>
          {["open", "pending", "resolved", "reopened", "merged"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <select className={field} value={priority} onChange={(event) => setPriority(event.target.value)}>
          {["low", "normal", "high"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <input className={field} value={assignee} onChange={(event) => setAssignee(event.target.value)} placeholder="Assigned admin" />
      </div>
      <textarea className={`${field} min-h-16 py-2`} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply to the customer" />
      <textarea className={`${field} min-h-16 py-2`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Private note" />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save ticket</button>
        <input className={`${field} max-w-xs`} value={into} onChange={(event) => setInto(event.target.value)} placeholder="Merge into ticket id" />
        <button type="button" className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => onSave({ action: "merge-ticket", id: ticket.id, into })}>Merge</button>
      </div>
    </form>
  );
}

function Staff({ desk, superAdmin, onSave }: { desk: DeskData; superAdmin: boolean; onSave: (payload: Record<string, unknown>) => void }) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("support");
  const [title, setTitle] = useState("");
  const [department, setDepartment] = useState("");
  const [phone, setPhone] = useState("");
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Roles and permissions</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">The owner account is Super Admin. Choose any member or partner and give them a role. They sign in with their existing password and only see the sections that role allows.</p>
      {superAdmin ? (
        <form className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); onSave({ action: "staff", email, fullName, role, title, department, phone }); }}>
          <input className={field} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Full name" required />
          <input className={field} type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email" required />
          <input className={field} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Job title" />
          <input className={field} value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="Department" />
          <input className={field} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" />
          <select className={field} value={role} onChange={(event) => setRole(event.target.value)}>
            {roles.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
          <button type="submit" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save admin</button>
        </form>
      ) : <p className="text-sm text-muted">Only the super admin can add or remove admins.</p>}
      <Panel title="Admins">
        {desk.staff.length === 0 ? <Empty>No extra admin accounts yet.</Empty> : (
          <ul className="grid gap-3">
            {desk.staff.map((person) => (
              <li key={person.email} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="grid gap-2">
                  <span><span className="font-semibold">{person.fullName || person.email}</span> · {person.status}{person.title ? ` · ${person.title}` : ""}{person.department ? ` · ${person.department}` : ""}</span>
                  {superAdmin ? <AdminRoleSelect email={person.email} name={person.fullName || person.email} role={person.role} status={person.status} /> : <span>{person.role}</span>}
                </span>
                {superAdmin ? (
                  <span className="flex gap-2">
                    <button type="button" className="font-semibold text-primary" onClick={() => onSave({ action: "staff-status", email: person.email, status: person.status === "active" ? "suspended" : "active" })}>{person.status === "active" ? "Suspend" : "Reactivate"}</button>
                    <button type="button" className="font-semibold text-primary" onClick={() => onSave({ action: "reset-admin", email: person.email })}>Reset password</button>
                    <button type="button" className="font-semibold text-danger" onClick={() => window.confirm(`Remove ${person.email}?`) && onSave({ action: "staff-status", email: person.email, status: "deleted" })}>Delete</button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="What each role can open">
        <ul className="grid gap-2 text-sm text-muted">
          {roles.map((role) => (
            <li key={role.id}><span className="font-semibold text-foreground">{role.label}:</span> {grantsFor(role.id).map((item) => permissionLabels[item as Permission]).join(", ")}.</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function Profile({ desk }: { desk: DeskData }) {
  const counts = desk.audit.reduce((map, entry) => map.set(entry.admin, (map.get(entry.admin) ?? 0) + 1), new Map<string, number>());
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Profile</h1>
      <Panel title="This sign-in">
        <p className="text-sm leading-6 text-muted">The owner signs in as Super Admin. Job title, department, and a profile photo can be saved for other admins on the Roles page. Two-factor authentication is not switched on. The session ends after 30 minutes without activity.</p>
      </Panel>
      <Panel title="Activity from the audit log">
        {counts.size === 0 ? <Empty>No logged actions yet.</Empty> : (
          <DataTable columns={["Admin", "Actions logged"]} rows={[...counts.entries()].map(([admin, count]) => [admin, String(count)])} />
        )}
      </Panel>
    </div>
  );
}

function AuditLog({ desk, superAdmin, onArchive }: { desk: DeskData; superAdmin: boolean; onArchive: (id: string) => void }) {
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Audit logs</h1>
      <p className="max-w-2xl text-sm leading-6 text-muted">Records are stored in the database and cannot be edited. Only the super admin can archive one, and that archive is logged too.</p>
      <Panel title="Recent actions">
        {desk.audit.length === 0 ? <Empty>No database audit records yet.</Empty> : (
          <DataTable
            columns={["When", "Admin", "Role", "Action", "Target", "Previous", "New", "IP", ""]}
            rows={desk.audit.map((entry) => [
              adminWhen(entry.at),
              entry.admin,
              entry.role || "—",
              entry.action,
              entry.target,
              entry.previous || "—",
              entry.next || "—",
              entry.ip || "—",
              superAdmin ? <button key={entry.id} type="button" className="text-xs font-semibold text-primary" onClick={() => onArchive(entry.id)}>Archive</button> : "—",
            ])}
          />
        )}
      </Panel>
    </div>
  );
}
