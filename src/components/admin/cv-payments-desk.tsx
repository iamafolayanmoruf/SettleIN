"use client";

import { useEffect, useMemo, useState } from "react";
import { cvPaymentLabel, cvPaymentStatuses, cvRefundLabel, cvRefundStatuses } from "@/lib/cv/catalog";
import type { CvPayment, CvRefund } from "@/lib/cv/store";

export function CvPaymentsDesk() {
  const [payments, setPayments] = useState<CvPayment[]>([]);
  const [refunds, setRefunds] = useState<CvRefund[]>([]);
  const [events, setEvents] = useState<{ id: string; eventType: string; result: string; createdAt: string }[]>([]);
  const [audits, setAudits] = useState<Record<string, unknown>[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [refundStatus, setRefundStatus] = useState("");
  const [queue, setQueue] = useState("");
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [linkRequest, setLinkRequest] = useState("");

  async function load() {
    const response = await fetch("/api/admin/cv-payments");
    const body = (await response.json()) as { payments?: CvPayment[]; refunds?: CvRefund[]; events?: { id: string; eventType: string; result: string; createdAt: string }[]; audits?: Record<string, unknown>[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Payments could not be loaded.");
      return;
    }
    setPayments(body.payments ?? []);
    setRefunds(body.refunds ?? []);
    setEvents(body.events ?? []);
    setAudits(body.audits ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => payments.filter((item) => {
    const haystack = `${item.id} ${item.requestId ?? ""} ${item.email} ${item.transactionReference}`.toLowerCase();
    const queueMatch = !queue
      || (queue === "unmatched" && item.unmatched)
      || (queue === "duplicate" && item.duplicate)
      || (queue === "failed" && item.status === "failed")
      || (queue === "chargeback" && item.status.startsWith("chargeback"));
    return haystack.includes(query.trim().toLowerCase()) && (!status || item.status === status) && (!refundStatus || item.refundStatus === refundStatus) && queueMatch;
  }), [payments, query, status, refundStatus, queue]);

  async function act(payload: Record<string, unknown>) {
    const response = await fetch("/api/admin/cv-payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That update could not be saved."));
    if (response.ok) await load();
  }

  function exportReport() {
    const rows = [["Payment ID", "Request ID", "Email", "Amount", "Currency", "Status", "Refund", "Reference", "Paid at"]];
    for (const item of payments) rows.push([item.id, item.requestId ?? "", item.email, String(item.amountPence), item.currency, item.status, item.refundStatus, item.transactionReference, item.paidAt ?? ""]);
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uk-cv-payments.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">UK CV Payments</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Review CV payments, refunds, unmatched payments, duplicates, failed payments, and chargebacks.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search transaction, request, or user" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All payment statuses</option>
          {cvPaymentStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={refundStatus} onChange={(event) => setRefundStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All refund statuses</option>
          {cvRefundStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={queue} onChange={(event) => setQueue(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All queues</option>
          <option value="unmatched">Unmatched payments</option>
          <option value="duplicate">Duplicate payments</option>
          <option value="failed">Failed payments</option>
          <option value="chargeback">Chargebacks</option>
        </select>
        <div className="flex gap-2">
          <button type="button" onClick={() => void act({ action: "reconcile" })} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Retry reconciliation</button>
          <button type="button" onClick={exportReport} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Export</button>
        </div>
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Transactions</h2>
        {visible.map((item) => (
          <article key={item.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="font-semibold">{item.id} · {cvPaymentLabel(item.status)}</p>
            <p className="text-muted">{item.email} · Request {item.requestId || "Unmatched"} · £{(item.amountPence / 100).toFixed(2)} {item.currency.toUpperCase()}</p>
            <p className="text-muted">Reference {item.transactionReference || "None"} · Reconciliation {item.reconciliationStatus}{item.duplicate ? " · Duplicate" : ""}{item.unmatched ? " · Unmatched" : ""}</p>
            {item.unmatched ? (
              <div className="mt-2 flex gap-2">
                <input value={linkRequest} onChange={(event) => setLinkRequest(event.target.value)} placeholder="Request ID" className="h-10 rounded-xl border border-border bg-background px-3" />
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "link", id: item.id, requestId: linkRequest })}>Link payment</button>
              </div>
            ) : null}
            {item.duplicate ? <button type="button" className="mt-2 text-sm font-semibold text-primary" onClick={() => void act({ action: "duplicate-refund", id: item.id })}>Refund duplicate payment</button> : null}
            {item.status === "chargeback_under_review" ? (
              <div className="mt-2 flex gap-3">
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "chargeback", id: item.id, status: "chargeback_won" })}>Chargeback Won</button>
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "chargeback", id: item.id, status: "chargeback_lost" })}>Chargeback Lost</button>
              </div>
            ) : null}
          </article>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Refund Requests</h2>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Decision note" className="rounded-xl border border-border bg-surface px-3 py-2 text-sm" />
        {refunds.map((item) => (
          <article key={item.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="font-semibold">{cvRefundLabel(item.status)}</p>
            <p>{item.reason}</p>
            {item.comments ? <p className="text-muted">{item.comments}</p> : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {cvRefundStatuses.map((statusItem) => (
                <button key={statusItem.value} type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "refund", id: item.id, status: statusItem.value, note })}>{statusItem.label}</button>
              ))}
            </div>
          </article>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="text-xl font-semibold">Webhook delivery history</h2>
        {events.map((item) => <p key={item.id} className="text-sm text-muted">{item.eventType} · {item.result} · {new Date(item.createdAt).toLocaleString("en-GB")}</p>)}
      </section>
      <section className="grid gap-2">
        <h2 className="text-xl font-semibold">Audit logs</h2>
        {audits.map((item) => <p key={String(item.id)} className="text-sm text-muted">{String(item.event_type ?? "")} · {String(item.event_source ?? "")} · {String(item.previous_status ?? "")} → {String(item.new_status ?? "")} · {item.created_at ? new Date(String(item.created_at)).toLocaleString("en-GB") : ""}</p>)}
      </section>
    </div>
  );
}
