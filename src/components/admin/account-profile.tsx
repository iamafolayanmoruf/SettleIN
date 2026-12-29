"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { AccountDossier, AccountPayment, AccountRequest } from "@/lib/admin/accounts";
import { adminDay, adminWhen, initials, pounds } from "@/lib/admin/format";
import { Empty, Panel } from "./ui";
import { DocumentForm, DocumentReview, ExportAccount, RequestDocument } from "./account-controls";
import { DocumentOpenButton } from "./document-popup";
import { roleTitle } from "@/lib/admin/rbac";
import { RoleAccessCard } from "./role-select";
import { AccountActions } from "./account-actions";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";

const userTabs = ["overview", "activity", "requests", "payments", "actions"];
const partnerTabs = ["overview", "verification", "bookings", "earnings", "reviews", "performance", "activity", "actions"];

export function AccountProfile({ account, tab, kind, assignRoles = false, adminRole = "", adminStatus = "" }: { account: AccountDossier; tab: string; kind: "user" | "partner"; assignRoles?: boolean; adminRole?: string; adminStatus?: string }) {
  const tabs = kind === "user" ? userTabs : partnerTabs;
  const current = tabs.includes(tab) ? tab : "overview";
  const base = kind === "user" ? `/admin/users/${account.summary.id}` : `/admin/partners/${account.summary.id}`;
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <Portrait name={account.summary.name} src={account.summary.avatarUrl} large />
        <div>
          <p className="text-sm font-semibold text-primary">{kind === "user" ? "User" : "Partner"}</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-[-0.04em]">{account.summary.name}</h1>
            {kind === "partner" && account.summary.partnerVerified ? <VerifiedPartnerBadge /> : null}
            {kind === "user" && account.summary.memberVerified ? <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-semibold text-white">Verified</span> : null}
          </div>
          <p className="mt-1 text-sm text-muted">{account.summary.email || "No email"} · {account.summary.status}{adminStatus === "active" && adminRole ? ` · ${roleTitle(adminRole)}` : ""}</p>
        </div>
        <ExportAccount account={account} />
      </header>
      <nav className="flex gap-2 overflow-x-auto" aria-label="Profile sections">
        {tabs.map((item) => (
          <Link key={item} href={`${base}?tab=${item}`} className={item === current ? "inline-flex min-h-10 shrink-0 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" : "inline-flex min-h-10 shrink-0 items-center rounded-full border border-border px-4 text-sm font-semibold"}>
            {label(item)}
          </Link>
        ))}
      </nav>
      {assignRoles ? <RoleAccessCard email={account.summary.email} name={account.summary.name} role={adminRole} status={adminStatus} /> : null}
      {current === "overview" ? <Overview account={account} kind={kind} /> : null}
      {current === "activity" ? <Activity account={account} /> : null}
      {current === "requests" || current === "bookings" ? <Requests account={account} /> : null}
      {current === "payments" ? <Payments account={account} /> : null}
      {current === "earnings" ? <PartnerEarnings account={account} /> : null}
      {current === "verification" ? <Files account={account} /> : null}
      {current === "reviews" ? <Reviews account={account} /> : null}
      {current === "performance" ? <Performance account={account} /> : null}
      {current === "actions" ? <AccountActions account={account} /> : null}
    </div>
  );
}

function Overview({ account, kind }: { account: AccountDossier; kind: "user" | "partner" }) {
  const rows = kind === "user"
    ? [
      ["Full Name", account.summary.name],
      ["Email", account.summary.email || "—"],
      ["Phone Number", account.summary.phone || "—"],
      ["Nationality", account.summary.nationality || "Not collected"],
      ["Date of Birth", account.dateOfBirth ? adminDay(account.dateOfBirth) : "Not collected"],
      ["Address", [account.address, account.summary.city, account.summary.postcode].filter(Boolean).join(", ") || "Not collected"],
      ["Registered Date", adminWhen(account.summary.registeredAt)],
      ["Last Login", adminWhen(account.summary.lastLogin)],
      ["Account Status", account.summary.status],
      ["Phone Verification Status", account.phoneVerified ? "Verified" : "Not verified"],
      ["Referral Information", account.summary.referral || "Not collected"],
    ]
    : [
      ["First Name", account.firstName || "—"],
      ["Other Name", account.otherName || "—"],
      ["Last Name", account.lastName || "—"],
      ["Email", account.summary.email || "—"],
      ["Phone Number", account.summary.phone || "—"],
      ["Category", account.summary.partnerRole || "—"],
      ["Status", account.summary.status],
      ["Last Login", adminWhen(account.summary.lastLogin)],
      ["Registered Date", adminWhen(account.summary.registeredAt)],
      ["Address", account.address || "—"],
      ["City", account.summary.city || "—"],
      ["Postcode", account.summary.postcode || "—"],
      ["Service Category", account.summary.partnerRole || account.servicesOffered || "—"],
      ["Emergency Contact", account.emergencyContact || "—"],
    ];
  return (
    <Panel title={kind === "user" ? "User Overview" : "Partner Overview"}>
      <dl className="grid gap-4 min-[768px]:grid-cols-2 min-[1200px]:grid-cols-3">
        {rows.map(([labelText, value]) => (
          <div key={labelText} className="rounded-2xl bg-card px-4 py-3">
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{labelText}</dt>
            <dd className="mt-1 text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function Activity({ account }: { account: AccountDossier }) {
  const [query, setQuery] = useState("");
  const events = account.timeline.filter((event) => !query.trim() || event.label.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Panel title="Activity">
      <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search activity" placeholder="Search activity" className="mb-4 min-h-11 w-full rounded-2xl border border-border bg-background px-3 text-sm" />
      {events.length === 0 ? <Empty>No activity yet.</Empty> : (
        <ol className="grid gap-3">
          {events.map((event, index) => (
            <li key={`${event.at}-${index}`} className="grid gap-1 rounded-2xl border border-border px-4 py-3 text-sm min-[768px]:grid-cols-[12rem_1fr]">
              <span className="text-muted">{adminWhen(event.at)}</span>
              <span>{event.label}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function Requests({ account }: { account: AccountDossier }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<AccountRequest | null>(null);
  const rows = useMemo(() => account.requests.filter((item) => `${item.service} ${item.reference} ${item.status}`.toLowerCase().includes(query.trim().toLowerCase())), [account.requests, query]);
  return (
    <div className="grid gap-4">
      <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search requests" placeholder="Search service, reference, or status" className="min-h-11 rounded-2xl border border-border bg-surface px-3 text-sm" />
      {rows.length === 0 ? <Empty>This account has not submitted a request.</Empty> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {rows.map((item) => (
            <li key={`${item.service}-${item.id}`}>
              <button type="button" onClick={() => setOpen(item)} className="grid h-full w-full gap-2 rounded-2xl border border-border bg-surface p-4 text-left shadow-sm">
                <span className="font-semibold">{item.service}</span>
                <span className="text-sm text-muted">{item.reference}</span>
                <span className="text-sm">{adminWhen(item.createdAt)}</span>
                <span className="w-fit rounded-full bg-lavender px-2 py-0.5 text-xs font-semibold text-primary">{item.status.replaceAll("_", " ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOpen(null)}>
          <aside role="dialog" aria-modal="true" className="h-full w-full max-w-xl overflow-y-auto bg-surface p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">{open.service}</p>
                <h2 className="text-xl font-semibold">{open.reference}</h2>
              </div>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setOpen(null)}>Close</button>
            </div>
            <dl className="mt-5 grid gap-2 text-sm">
              {open.details.map((detail) => <div key={detail.label} className="flex justify-between gap-3"><dt className="text-muted">{detail.label}</dt><dd className="text-right font-medium">{detail.value}</dd></div>)}
              <div className="flex justify-between gap-3"><dt className="text-muted">Assigned partner</dt><dd className="font-medium">{open.partner}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Status</dt><dd className="font-medium">{open.status.replaceAll("_", " ")}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment</dt><dd className="font-medium">{open.paymentStatus || "—"} {open.amountPence ? pounds(open.amountPence) : ""}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment reference</dt><dd className="font-medium">{open.paymentReference || "—"}</dd></div>
            </dl>
            <h3 className="mt-5 text-sm font-semibold">Status history</h3>
            <ol className="mt-2 grid gap-2 text-sm">
              {open.history.map((event, index) => <li key={`${event.at}-${index}`}>{adminWhen(event.at)} · {event.label}</li>)}
            </ol>
            <h3 className="mt-5 text-sm font-semibold">Internal admin notes</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{open.partnerNotes || account.notes[0]?.body || "No internal notes on this request."}</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Payments({ account }: { account: AccountDossier }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<AccountPayment | null>(null);
  const rows = account.payments.filter((item) => `${item.id} ${item.label} ${item.status} ${item.bookingReference}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="grid gap-4">
      <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search payments" placeholder="Search reference, service, or status" className="min-h-11 rounded-2xl border border-border bg-surface px-3 text-sm" />
      {rows.length === 0 ? <Empty>No payments are stored for this account.</Empty> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {rows.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setOpen(item)} className="grid h-full w-full gap-2 rounded-2xl border border-border bg-surface p-4 text-left shadow-sm">
                <span className="font-semibold">{item.id}</span>
                <span className="text-sm">{item.label}</span>
                <span className="text-sm font-semibold">{pounds(item.amountPence)}</span>
                <span className="text-sm text-muted">{item.method}</span>
                <span className="text-sm text-muted">{item.paidAt ? adminWhen(item.paidAt) : adminWhen(item.createdAt)}</span>
                <span className="w-fit rounded-full bg-lavender px-2 py-0.5 text-xs font-semibold text-primary">{item.status}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOpen(null)}>
          <aside role="dialog" aria-modal="true" className="h-full w-full max-w-xl overflow-y-auto bg-surface p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-semibold">Transaction</h2>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setOpen(null)}>Close</button>
            </div>
            <dl className="mt-5 grid gap-2 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment reference</dt><dd className="font-medium">{open.id}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Service purchased</dt><dd className="text-right font-medium">{open.label}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Amount</dt><dd className="font-medium">{pounds(open.amountPence)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment method</dt><dd className="font-medium">{open.method}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment date</dt><dd className="font-medium">{open.paidAt ? adminWhen(open.paidAt) : "Not paid"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Payment status</dt><dd className="font-medium">{open.status}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Booking reference</dt><dd className="font-medium">{open.bookingReference}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Refund history</dt><dd className="font-medium">{open.refunds}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Linked request</dt><dd className="font-medium">{open.bookingReference}</dd></div>
            </dl>
            <h3 className="mt-5 text-sm font-semibold">Payment breakdown</h3>
            <dl className="mt-2 grid gap-2 text-sm">
              {open.breakdown.map((item) => <div key={item.label} className="flex justify-between gap-3"><dt className="text-muted">{item.label}</dt><dd className="font-medium">{pounds(item.amountPence)}</dd></div>)}
              <div className="flex justify-between gap-3"><dt className="text-muted">Total</dt><dd className="font-medium">{pounds(open.amountPence)}</dd></div>
            </dl>
            <p className="mt-5 text-sm leading-6 text-muted">Invoice and receipt: {open.label} · {pounds(open.amountPence)} · {open.status}.</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function PartnerEarnings({ account }: { account: AccountDossier }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const waiting = account.payouts.filter((item) => item.status !== "Paid");
  const owed = waiting.reduce((sum, item) => sum + item.amountPence, 0);

  async function pay() {
    setPending(true);
    const response = await fetch("/api/admin/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerId: account.summary.id }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setConfirm(false);
    setMessage(body?.message || (response.ok ? "Paid." : "That payment could not be recorded."));
    if (response.ok) window.location.reload();
  }

  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <Panel title="Partner earnings">
        <p className="text-3xl font-semibold">{pounds(owed)}</p>
        <p className="mt-2 text-sm text-muted">{waiting.length ? `${waiting.length} trip${waiting.length === 1 ? "" : "s"} waiting to be paid.` : "Nothing is waiting to be paid."}</p>
        {account.bank?.accountNumber ? <p className="mt-2 text-sm">{account.bank.bankName || "Bank"} · {account.bank.accountHolder || "Account"} · {account.bank.accountNumber}</p> : <p className="mt-2 text-sm text-muted">Bank details are not saved yet. You can still record the payment.</p>}
        {owed > 0 ? <button type="button" className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setConfirm(true)}>Pay partner</button> : null}
      </Panel>
      {account.payouts.length === 0 ? <Empty>No trip earnings are stored for this partner.</Empty> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {account.payouts.map((item) => (
            <li key={item.bookingId} className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <p className="font-semibold">{item.bookingId}</p>
              <p className="mt-2 text-lg font-semibold">{pounds(item.amountPence)}</p>
              <p className="mt-2 w-fit rounded-full bg-lavender px-2 py-0.5 text-xs font-semibold text-primary">{item.status}</p>
              <p className="mt-2 text-sm text-muted">{item.paidAt ? adminWhen(item.paidAt) : "Waiting for payment"}</p>
            </li>
          ))}
        </ul>
      )}
      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div role="dialog" aria-modal="true" className="grid w-full max-w-md gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Pay this partner?</h2>
            <p className="text-sm leading-6 text-muted">This records {pounds(owed)} as paid. The partner will see it on their dashboard.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pending} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void pay()}>{pending ? "Paying…" : "Confirm payment"}</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Files({ account }: { account: AccountDossier }) {
  return (
    <div className="grid gap-4">
      <RequestDocument accountId={account.summary.id} />
      <DocumentForm accountId={account.summary.id} />
      <Panel title="Verification documents">
        {account.documents.length === 0 ? <Empty>No documents are on file.</Empty> : (
          <div className="grid gap-4">
            {account.documents.map((document) => (
              <article key={document.id} className="grid gap-3 rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{document.kind}</p>
                    <p className="text-sm text-muted">{document.fileName || "No file yet"} · {document.status} · {adminWhen(document.createdAt)}</p>
                  </div>
                  <DocumentOpenButton title={document.kind} fileName={document.fileName} url={document.fileUrl} />
                </div>
                <DocumentReview accountId={account.summary.id} document={document} />
              </article>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Reviews({ account }: { account: AccountDossier }) {
  const total = account.reviews.length;
  const average = total ? account.reviews.reduce((sum, review) => sum + review.rating, 0) / total : 0;
  const fiveStar = account.reviews.filter((review) => review.rating === 5).length;
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 min-[768px]:grid-cols-3">
        <Panel title="Overall rating"><p className="text-3xl font-semibold">{total ? average.toFixed(1) : "—"}</p></Panel>
        <Panel title="Total reviews"><p className="text-3xl font-semibold">{total}</p></Panel>
        <Panel title="5-star reviews"><p className="text-3xl font-semibold">{fiveStar}</p></Panel>
      </div>
      {total === 0 ? <Empty>Partner reviews appear here after a customer rates a completed trip.</Empty> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {account.reviews.map((review) => (
            <li key={review.bookingId} className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <p className="font-semibold">{review.customerName}</p>
              <p className="mt-1 text-sm font-semibold text-primary">{"★".repeat(review.rating)} · {review.rating}/5</p>
              <p className="mt-3 text-sm leading-6">{review.comment || "No comment"}</p>
              <p className="mt-3 text-xs text-muted">{review.reference}</p>
              <p className="text-xs text-muted">{adminWhen(review.reviewedAt)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Performance({ account }: { account: AccountDossier }) {
  const total = account.requests.length;
  const completed = account.requests.filter((item) => item.status === "completed").length;
  return (
    <div className="grid gap-3 min-[768px]:grid-cols-3">
      <Panel title="Requests"><p className="text-3xl font-semibold">{total}</p></Panel>
      <Panel title="Completed"><p className="text-3xl font-semibold">{completed}</p></Panel>
      <Panel title="Last login"><p className="text-lg font-semibold">{adminDay(account.summary.lastLogin)}</p></Panel>
    </div>
  );
}

function label(tab: string) {
  const names: Record<string, string> = { overview: "Overview", activity: "Activity", requests: "Requests", payments: "Payments", actions: "Actions", verification: "Verification", bookings: "Bookings", earnings: "Earnings", reviews: "Reviews", performance: "Performance" };
  return names[tab] ?? tab;
}

function Portrait({ name, src, large }: { name: string; src: string; large?: boolean }) {
  const size = large ? "h-16 w-16 text-lg" : "h-8 w-8 text-xs";
  if (src.startsWith("https://")) return <img src={src} alt="" className={`${size} rounded-full object-cover`} />;
  return <span className={`grid ${size} place-items-center rounded-full bg-lavender font-semibold text-primary`}>{initials(name)}</span>;
}
