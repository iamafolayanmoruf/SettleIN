"use client";

import { useEffect, useMemo, useState } from "react";
import { paymentServiceLabel, paymentServices, paymentStatusLabel, paymentStatuses } from "@/lib/payments/catalog";
import type { PlatformAudit, PlatformPayment, PlatformWebhookEvent } from "@/lib/payments/store";
import { PickupFinanceRecords } from "./pickup-finance-records";

export function PaymentsDesk() {
  const [payments, setPayments] = useState<PlatformPayment[]>([]);
  const [events, setEvents] = useState<PlatformWebhookEvent[]>([]);
  const [audits, setAudits] = useState<PlatformAudit[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [provider, setProvider] = useState("");
  const [refundStatus, setRefundStatus] = useState("");
  const [service, setService] = useState("");
  const [queue, setQueue] = useState("");
  const [from, setFrom] = useState("");
  const [message, setMessage] = useState("");
  const [linkRequest, setLinkRequest] = useState("");
  const [linkService, setLinkService] = useState("uk_cv_assistant");

  async function load() {
    const response = await fetch("/api/admin/payments");
    const body = (await response.json()) as { payments?: PlatformPayment[]; events?: PlatformWebhookEvent[]; audits?: PlatformAudit[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Payments could not be loaded.");
      return;
    }
    setPayments(body.payments ?? []);
    setEvents(body.events ?? []);
    setAudits(body.audits ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => payments.filter((item) => {
    const haystack = `${item.fullName} ${item.email} ${item.requestId} ${item.transactionId} ${item.paymentReference} ${item.service} ${item.id}`.toLowerCase();
    const queueMatch = !queue
      || (queue === "unmatched" && item.unmatched)
      || (queue === "duplicate" && item.duplicate)
      || (queue === "failed" && (item.status === "failed" || item.status === "cancelled" || item.status === "expired"))
      || (queue === "chargeback" && item.status.startsWith("chargeback"));
    const dateMatch = !from || item.createdAt.slice(0, 10) >= from;
    return haystack.includes(query.trim().toLowerCase())
      && (!status || item.status === status)
      && (!provider || item.provider === provider)
      && (!refundStatus || item.refundStatus === refundStatus)
      && (!service || item.service === service)
      && queueMatch
      && dateMatch;
  }), [payments, query, status, provider, refundStatus, service, queue, from]);

  const paid = payments.filter((item) => item.status === "paid");
  const revenue = paid.reduce((sum, item) => sum + item.amountPence, 0);

  async function act(payload: Record<string, unknown>) {
    const response = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That update could not be saved."));
    if (response.ok) await load();
  }

  function exportReport() {
    const rows = [["Payment ID", "Name", "Email", "Service", "Request ID", "Amount", "Currency", "Status", "Provider", "Reference", "Transaction", "Refund", "Paid at"]];
    for (const item of visible) rows.push([item.id, item.fullName, item.email, item.service, item.requestId, String(item.amountPence), item.currency, item.status, item.provider, item.paymentReference, item.transactionId, item.refundStatus, item.paidAt ?? ""]);
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "settlingin-payments.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Payments</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Review every SettlingIN payment, webhook, refund, chargeback, and unmatched transaction.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-4">
        <article className="rounded-2xl border border-border bg-surface p-4"><p className="text-sm text-muted">Paid revenue</p><p className="mt-1 text-2xl font-semibold">£{(revenue / 100).toFixed(2)}</p></article>
        <article className="rounded-2xl border border-border bg-surface p-4"><p className="text-sm text-muted">Paid</p><p className="mt-1 text-2xl font-semibold">{paid.length}</p></article>
        <article className="rounded-2xl border border-border bg-surface p-4"><p className="text-sm text-muted">Failed</p><p className="mt-1 text-2xl font-semibold">{payments.filter((item) => item.status === "failed").length}</p></article>
        <article className="rounded-2xl border border-border bg-surface p-4"><p className="text-sm text-muted">Unmatched</p><p className="mt-1 text-2xl font-semibold">{payments.filter((item) => item.unmatched).length}</p></article>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, request, transaction, or reference" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All payment statuses</option>
          {paymentStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={service} onChange={(event) => setService(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All services</option>
          {paymentServices.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <select value={provider} onChange={(event) => setProvider(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All providers</option>
          <option value="stripe">Stripe</option>
          <option value="paystack">Paystack</option>
          <option value="flutterwave">Flutterwave</option>
          <option value="demo">Demo</option>
        </select>
        <select value={refundStatus} onChange={(event) => setRefundStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All refund statuses</option>
          <option value="refund_requested">Refund requested</option>
          <option value="refund_approved">Refund approved</option>
          <option value="refund_processed">Refund processed</option>
          <option value="refund_declined">Refund declined</option>
        </select>
        <select value={queue} onChange={(event) => setQueue(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All queues</option>
          <option value="unmatched">Unmatched payments</option>
          <option value="duplicate">Duplicate payments</option>
          <option value="failed">Failed payments</option>
          <option value="chargeback">Chargebacks</option>
        </select>
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <div className="flex gap-2">
          <button type="button" onClick={() => void act({ action: "reconcile" })} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Retry reconciliation</button>
          <button type="button" onClick={exportReport} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Export</button>
        </div>
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <PickupFinanceRecords />
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Transactions</h2>
        {visible.length === 0 ? <p className="text-sm text-muted">No payments match these filters.</p> : visible.map((item) => (
          <article key={item.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
            <p className="font-semibold">{item.paymentReference} · {paymentStatusLabel(item.status)}</p>
            <p className="text-muted">{item.fullName || "Unknown"} · {item.email} · {paymentServiceLabel(item.service)}</p>
            <p className="text-muted">Request {item.requestId || "Unmatched"} · £{(item.amountPence / 100).toFixed(2)} {item.currency.toUpperCase()} · {item.provider}</p>
            <p className="text-muted">Transaction {item.transactionId || "None"} · Reconciliation {item.reconciliationStatus}{item.duplicate ? " · Duplicate" : ""}{item.unmatched ? " · Unmatched" : ""}{item.refundStatus ? ` · ${item.refundStatus}` : ""}</p>
            {item.unmatched ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <input value={linkRequest} onChange={(event) => setLinkRequest(event.target.value)} placeholder="Request ID" className="h-10 rounded-xl border border-border bg-background px-3" />
                <select value={linkService} onChange={(event) => setLinkService(event.target.value)} className="h-10 rounded-xl border border-border bg-background px-3">
                  {paymentServices.map((serviceItem) => <option key={serviceItem.id} value={serviceItem.id}>{serviceItem.label}</option>)}
                </select>
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "link", id: item.id, requestId: linkRequest, service: linkService })}>Link payment</button>
              </div>
            ) : null}
            {item.status === "paid" || item.duplicate ? <button type="button" className="mt-2 text-sm font-semibold text-primary" onClick={() => void act({ action: "refund", id: item.id })}>Process refund</button> : null}
            {item.status === "chargeback_under_review" ? (
              <div className="mt-2 flex gap-3">
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "chargeback", id: item.id, status: "chargeback_won" })}>Chargeback Won</button>
                <button type="button" className="text-sm font-semibold text-primary" onClick={() => void act({ action: "chargeback", id: item.id, status: "chargeback_lost" })}>Chargeback Lost</button>
              </div>
            ) : null}
          </article>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="text-xl font-semibold">Webhook delivery history</h2>
        {events.length === 0 ? <p className="text-sm text-muted">No webhook events yet.</p> : events.map((item) => <p key={item.id} className="text-sm text-muted">{item.provider} · {item.eventType} · {item.result} · {new Date(item.createdAt).toLocaleString("en-GB")}</p>)}
      </section>
      <section className="grid gap-2">
        <h2 className="text-xl font-semibold">Audit logs</h2>
        {audits.length === 0 ? <p className="text-sm text-muted">No payment audit records yet.</p> : audits.map((item) => <p key={String(item.id)} className="text-sm text-muted">{String(item.event_type ?? "")} · {String(item.payment_reference ?? "")} · {String(item.previous_status ?? "")} → {String(item.new_status ?? "")} · {item.created_at ? new Date(String(item.created_at)).toLocaleString("en-GB") : ""}</p>)}
      </section>
    </div>
  );
}
