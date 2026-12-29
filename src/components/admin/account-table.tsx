"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AccountSummary } from "@/lib/admin/accounts";
import { adminWhen, initials, pounds } from "@/lib/admin/format";
import { partnerCategories } from "@/lib/partner/model";
import { roleTitle } from "@/lib/admin/rbac";
import { AdminRoleSelect } from "./role-select";

type Kind = "user" | "partner";

const pageSize = 20;

export function AccountTable({ kind, connected, accounts, statusLabel, assignRoles = false }: { kind: Kind; connected: boolean; accounts: AccountSummary[]; statusLabel?: string; assignRoles?: boolean }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [verified, setVerified] = useState("all");
  const [verification, setVerification] = useState("all");
  const [badge, setBadge] = useState("all");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "registeredAt", dir: "desc" });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = accounts.filter((account) => {
      if (status !== "all" && account.status !== status) return false;
      if (verified === "verified" && !account.emailVerified) return false;
      if (verified === "unverified" && account.emailVerified) return false;
      if (kind === "partner" && verification !== "all" && account.verification !== verification) return false;
      if (kind === "partner" && badge === "verified" && !account.partnerVerified) return false;
      if (kind === "partner" && badge === "unverified" && account.partnerVerified) return false;
      if (!needle) return true;
      const haystack = [account.name, account.email, account.phone, account.city, account.area, account.postcode, account.nationality, account.businessName, account.partnerRole, account.referral].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    rows.sort((a, b) => dir * compare(valueOf(a, sort.key), valueOf(b, sort.key)));
    return rows;
  }, [accounts, badge, kind, query, sort, status, verification, verified]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const visible = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">{kind === "user" ? "Users" : "Partners"}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {statusLabel ?? (connected ? `${accounts.length} ${kind === "user" ? "member" : "partner"} accounts on the platform.` : "Loading accounts…")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => downloadCsv(kind, filtered)}>CSV</button>
          <button type="button" className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => downloadExcel(kind, filtered)}>Excel</button>
          <button type="button" className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => window.print()}>PDF</button>
        </div>
      </div>
      <div className="grid gap-3 rounded-2xl border border-border bg-surface p-4 md:grid-cols-[1.4fr_repeat(3,minmax(0,0.7fr))]">
        <label className="grid gap-1 text-sm font-semibold">
          Search
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="Name, email, phone, city, postcode" className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Status
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="banned">Banned</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Email
          <select value={verified} onChange={(event) => { setVerified(event.target.value); setPage(0); }} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
            <option value="all">All</option>
            <option value="verified">Verified</option>
            <option value="unverified">Unverified</option>
          </select>
        </label>
        {kind === "partner" ? (
          <label className="grid gap-1 text-sm font-semibold">
            Verification
            <select value={verification} onChange={(event) => { setVerification(event.target.value); setPage(0); }} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
              <option value="all">All</option>
              <option value="not_submitted">Not submitted</option>
              <option value="pending">Under review</option>
              <option value="approved">Verification complete</option>
              <option value="rejected">Rejected</option>
              <option value="more_info">Additional information required</option>
              <option value="expired">Verification expired</option>
              <option value="in_progress">In progress</option>
            </select>
          </label>
        ) : <div />}
        {kind === "partner" ? (
          <label className="grid gap-1 text-sm font-semibold">
            Verified Partner
            <select value={badge} onChange={(event) => { setBadge(event.target.value); setPage(0); }} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
              <option value="all">All</option>
              <option value="verified">Verified Drivers</option>
              <option value="unverified">Unverified Drivers</option>
            </select>
          </label>
        ) : null}
      </div>
      <label className="grid max-w-xs gap-1 text-sm font-semibold">
        Sort
        <select value={`${sort.key}:${sort.dir}`} onChange={(event) => { const [key, dir] = event.target.value.split(":"); setSort({ key, dir: dir === "asc" ? "asc" : "desc" }); }} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
          <option value="registeredAt:desc">Newest registered</option>
          <option value="registeredAt:asc">Oldest registered</option>
          <option value="name:asc">Name A to Z</option>
          <option value="lastLogin:desc">Recent login</option>
          <option value="status:asc">Status</option>
        </select>
      </label>
      {visible.length === 0 ? <p className="rounded-2xl border border-border bg-surface p-4 text-sm leading-6 text-muted">No accounts match these filters.</p> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {visible.map((account) => (
            <li key={account.id} className="grid gap-2 rounded-2xl border border-border bg-surface p-4 shadow-sm">
              {cell(kind, account, "name", assignRoles)}
              <p className="text-sm text-muted">{account.email || "No email"}</p>
              <p className="text-sm">{account.phone || "No phone"}</p>
              <p className="text-sm">{[account.city, account.postcode].filter(Boolean).join(" · ") || "No location"}</p>
              {kind === "partner" ? <p className="text-sm">{account.partnerRole || "Partner"} · {account.verification.replaceAll("_", " ")}</p> : <p className="text-sm">{account.nationality || "Nationality not collected"}</p>}
              <p className="text-sm">Last login {adminWhen(account.lastLogin)}</p>
              <span className="w-fit rounded-full bg-lavender px-2 py-0.5 text-xs font-semibold text-primary">{account.status}</span>
              {kind === "partner" && account.partnerVerified ? <span className="w-fit rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white">Verified Partner</span> : null}
              {assignRoles ? cell(kind, account, "adminRole", assignRoles) : null}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-3 text-sm">
        <p className="text-muted">{filtered.length} shown · page {safePage + 1} of {pages}</p>
        <div className="flex gap-2">
          <button type="button" className="min-h-10 rounded-full border border-border px-4 font-semibold" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Previous</button>
          <button type="button" className="min-h-10 rounded-full border border-border px-4 font-semibold" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>Next</button>
        </div>
      </div>
    </div>
  );
}

const userColumns = [
  { key: "name", label: "Name" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "city", label: "City" },
  { key: "area", label: "Area" },
  { key: "postcode", label: "Postcode" },
  { key: "nationality", label: "Nationality" },
  { key: "registeredAt", label: "Registered" },
  { key: "lastLogin", label: "Last login" },
  { key: "emailVerified", label: "Email" },
  { key: "status", label: "Status" },
  { key: "requests", label: "Requests" },
  { key: "completed", label: "Completed" },
  { key: "aiUses", label: "AI" },
  { key: "tickets", label: "Tickets" },
  { key: "referral", label: "Referral" },
  { key: "adminRole", label: "Admin role" },
];

const partnerColumns = [
  { key: "businessName", label: "Business" },
  { key: "name", label: "Partner" },
  { key: "partnerRole", label: "Category" },
  { key: "email", label: "Email" },
  { key: "phone", label: "Phone" },
  { key: "city", label: "City" },
  { key: "area", label: "Areas" },
  { key: "postcode", label: "Postcodes" },
  { key: "completed", label: "Jobs" },
  { key: "reviews", label: "Reviews" },
  { key: "earningsPence", label: "Earnings" },
  { key: "registeredAt", label: "Registered" },
  { key: "verification", label: "Verification" },
  { key: "partnerVerified", label: "Verified Partner" },
  { key: "hidden", label: "Listing" },
  { key: "status", label: "Status" },
  { key: "adminRole", label: "Admin role" },
  { key: "actions", label: "Actions" },
];

function cell(kind: Kind, account: AccountSummary, key: string, assignRoles: boolean) {
  if (key === "name" || key === "businessName") {
    const href = kind === "user" ? `/admin/users/${account.id}` : `/admin/partners/${account.id}`;
    const label = key === "businessName" ? account.businessName || "No business name" : account.name;
    return (
      <Link href={href} className="inline-flex items-center gap-2 font-semibold text-primary">
        <Portrait name={key === "businessName" ? account.businessName || account.name : account.name} src={key === "businessName" ? account.logoUrl : account.avatarUrl} />
        {label}
      </Link>
    );
  }
  if (key === "adminRole") {
    if (!assignRoles) return account.adminStatus === "active" && account.adminRole ? roleTitle(account.adminRole) : "Member";
    return <AdminRoleSelect email={account.email} name={account.name} role={account.adminRole} status={account.adminStatus} />;
  }
  if (key === "actions" && kind === "partner") return <PartnerActions account={account} />;
  if (key === "partnerRole") return roleLabel(account.partnerRole);
  if (key === "verification") return verificationWord(account.verification);
  if (key === "partnerVerified") return account.partnerVerified ? "Verified Partner" : "Unverified";
  if (key === "status") return statusWord(account.status);
  if (key === "emailVerified") return account.emailVerified ? "Verified" : "Unverified";
  if (key === "registeredAt" || key === "lastLogin") return adminWhen(String(account[key as keyof AccountSummary] ?? ""));
  if (key === "earningsPence") return pounds(account.earningsPence);
  if (key === "hidden") return account.hidden ? "Hidden" : account.featured ? "Featured" : "Listed";
  if (key === "tickets" || key === "reviews") return "—";
  const value = account[key as keyof AccountSummary];
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === "" || value == null) return "—";
  return String(value);
}

function verificationWord(value: string) {
  if (value === "approved") return "Verification Complete";
  if (value === "pending") return "Under Review";
  if (value === "rejected") return "Rejected";
  if (value === "more_info") return "Additional Information Required";
  if (value === "expired") return "Verification Expired";
  if (value === "in_progress") return "In Progress";
  return "Draft";
}

function statusWord(value: string) {
  if (value === "suspended") return "Suspended";
  if (value === "banned") return "Banned";
  return "Active";
}

function roleLabel(role: string) {
  return partnerCategories.find((item) => item.id === role)?.label || role || "—";
}

function PartnerActions({ account }: { account: AccountSummary }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function run(action: "suspend" | "ban" | "activate") {
    const label = action === "ban" ? `Ban ${account.name}?` : action === "suspend" ? `Suspend ${account.name}?` : `Reactivate ${account.name}?`;
    if (!window.confirm(label)) return;
    setPending(true);
    const response = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId: account.id, email: account.email }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Updated." : "That action failed."));
  }

  return (
    <div className="grid min-w-44 gap-1">
      <div className="flex flex-wrap gap-2">
        <Link href={`/admin/partners/${account.id}`} className="font-semibold text-primary">Open</Link>
        {account.status === "active" ? <button type="button" className="font-semibold text-primary" disabled={pending} onClick={() => void run("suspend")}>Suspend</button> : <button type="button" className="font-semibold text-primary" disabled={pending} onClick={() => void run("activate")}>Reactivate</button>}
        {account.status !== "banned" ? <button type="button" className="font-semibold text-danger" disabled={pending} onClick={() => void run("ban")}>Ban</button> : null}
      </div>
      {message ? <p className="max-w-48 text-xs leading-5 text-muted">{message}</p> : null}
    </div>
  );
}

function Portrait({ name, src }: { name: string; src: string }) {
  if (src.startsWith("https://")) return <img src={src} alt="" className="h-8 w-8 rounded-full object-cover" />;
  return <span className="grid h-8 w-8 place-items-center rounded-full bg-lavender text-xs font-semibold text-primary">{initials(name)}</span>;
}

function valueOf(account: AccountSummary, key: string) {
  if (!(key in account)) return "";
  const value = account[key as keyof AccountSummary];
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  return String(value ?? "").toLowerCase();
}

function compare(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

function downloadCsv(kind: Kind, rows: AccountSummary[]) {
  const columns = kind === "user" ? userColumns : partnerColumns;
  const lines = [columns.map((column) => column.label).join(",")];
  for (const row of rows) lines.push(columns.map((column) => csv(plain(row, column.key))).join(","));
  download(`settlingin-${kind}s.csv`, lines.join("\n"), "text/csv");
}

function downloadExcel(kind: Kind, rows: AccountSummary[]) {
  const columns = kind === "user" ? userColumns : partnerColumns;
  const head = columns.map((column) => `<th>${column.label}</th>`).join("");
  const body = rows.map((row) => `<tr>${columns.map((column) => `<td>${plain(row, column.key)}</td>`).join("")}</tr>`).join("");
  download(`settlingin-${kind}s.xls`, `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`, "application/vnd.ms-excel");
}

function plain(account: AccountSummary, key: string) {
  if (key === "emailVerified") return account.emailVerified ? "Verified" : "Unverified";
  if (key === "registeredAt" || key === "lastLogin") return adminWhen(String(account[key as keyof AccountSummary] ?? ""));
  if (key === "earningsPence") return pounds(account.earningsPence);
  if (key === "hidden") return account.hidden ? "Hidden" : account.featured ? "Featured" : "Listed";
  if (key === "reviews" || key === "tickets" || key === "actions") return "";
  if (key === "adminRole") return account.adminStatus === "active" && account.adminRole ? roleTitle(account.adminRole) : "Member";
  if (key === "verification") return verificationWord(account.verification);
  if (key === "status") return statusWord(account.status);
  if (key === "partnerRole") return roleLabel(account.partnerRole);
  const value = account[key as keyof AccountSummary];
  return value == null || value === "" ? "" : String(value);
}

function csv(value: string) {
  return `"${value.replaceAll("\"", "\"\"")}"`;
}

function download(name: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
