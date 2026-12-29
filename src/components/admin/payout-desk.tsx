"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatPence } from "@/lib/pickup/money";

type Payout = {
  partnerId: string;
  name: string;
  email: string;
  amountPence: number;
  trips: number;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  sortCode: string;
};

type Paid = {
  partnerId: string;
  bookingId: string;
  amountPence: number;
  paidAt: string;
};

function sortLabel(value: string) {
  return value.length === 6 ? `${value.slice(0, 2)}-${value.slice(2, 4)}-${value.slice(4)}` : value;
}

export function PayoutDesk() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [paid, setPaid] = useState<Paid[]>([]);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const [confirm, setConfirm] = useState<Payout | null>(null);

  async function load() {
    const response = await fetch("/api/admin/payouts");
    const body = (await response.json().catch(() => null)) as { payouts?: Payout[]; paid?: Paid[]; message?: string } | null;
    if (!response.ok) {
      setMessage(body?.message || "Payouts could not be loaded.");
      return;
    }
    setPayouts(body?.payouts ?? []);
    setPaid(body?.paid ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function pay(partnerId: string) {
    setPending(partnerId);
    setMessage("");
    const response = await fetch("/api/admin/payouts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ partnerId }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    setConfirm(null);
    setMessage(body?.message || (response.ok ? "Paid." : "That payout could not be confirmed."));
    if (response.ok) await load();
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return payouts.filter((item) => !needle || `${item.name} ${item.email} ${item.bankName}`.toLowerCase().includes(needle));
  }, [payouts, query]);

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Payouts</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Pay a partner from here. The amount moves from pending to paid, the partner is notified, and the payment appears on their dashboard.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search partners waiting to be paid" placeholder="Search partner, email, or bank" className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
      {visible.length === 0 ? <p className="rounded-2xl border border-border bg-surface px-6 py-12 text-center text-sm text-muted">No partner is waiting to be paid.</p> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {visible.map((item) => (
            <li key={item.partnerId} className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
              <Link href={`/admin/partners/${item.partnerId}?tab=earnings`} className="text-lg font-semibold">{item.name || "Partner"}</Link>
              <p className="mt-1 text-sm text-muted">{item.email || "No email"} · {item.trips} trip{item.trips === 1 ? "" : "s"}</p>
              <p className="mt-4 text-2xl font-semibold">{formatPence(item.amountPence)}</p>
              <p className="mt-3 text-sm leading-6">{item.accountNumber ? `${item.bankName || "Bank"} · ${item.accountHolder || "Account"} · ${sortLabel(item.sortCode)} · ${item.accountNumber}` : "Bank details are not saved yet. You can still record the payment."}</p>
              <button type="button" disabled={pending === item.partnerId} onClick={() => setConfirm(item)} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">Pay partner</button>
            </li>
          ))}
        </ul>
      )}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <h2 className="text-lg font-semibold">Recent payments</h2>
        {paid.length === 0 ? <p className="mt-3 text-sm text-muted">No partner payments have been recorded yet.</p> : (
          <ul className="mt-4 grid gap-2">
            {paid.map((item) => (
              <li key={`${item.partnerId}-${item.bookingId}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-card px-4 py-3 text-sm">
                <span>{item.bookingId}</span>
                <span className="font-semibold">{formatPence(item.amountPence)}</span>
                <span className="text-muted">{item.paidAt ? new Date(item.paidAt).toLocaleString("en-GB", { timeZone: "Europe/London" }) : "Paid"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div role="dialog" aria-modal="true" className="grid w-full max-w-md gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Pay {confirm.name || "this partner"}?</h2>
            <p className="text-sm leading-6 text-muted">This records {formatPence(confirm.amountPence)} as paid. The partner will see it on their earnings and payouts pages.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={Boolean(pending)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void pay(confirm.partnerId)}>{pending ? "Paying…" : "Confirm payment"}</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirm(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
