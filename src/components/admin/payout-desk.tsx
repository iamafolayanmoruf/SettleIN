"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

function sortLabel(value: string) {
  return value.length === 6 ? `${value.slice(0, 2)}-${value.slice(2, 4)}-${value.slice(4)}` : value;
}

export function PayoutDesk() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");

  async function load() {
    const response = await fetch("/api/admin/payouts");
    const body = (await response.json().catch(() => null)) as { payouts?: Payout[]; message?: string } | null;
    if (!response.ok) {
      setMessage(body?.message || "Payouts could not be loaded.");
      return;
    }
    setPayouts(body?.payouts ?? []);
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
    setMessage(body?.message || (response.ok ? "Paid." : "That payout could not be confirmed."));
    if (response.ok) await load();
  }

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[10px] font-bold tracking-[0.14em] text-muted">SUPPORT TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Payouts</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Partners who are owed money are listed here with the amount to pay. Confirm a payout after it has been sent. The partner is emailed, and the amount moves from pending to paid.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      {payouts.length === 0 ? <p className="rounded-[1.5rem] border border-dashed border-border bg-surface px-6 py-12 text-center text-sm text-muted">No partner is waiting to be paid.</p> : (
        <ul className="grid gap-3">
          {payouts.map((item) => (
            <li key={item.partnerId} className="rounded-[1.5rem] border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/admin/partners/${item.partnerId}?tab=earnings`} className="text-lg font-semibold">{item.name || "Partner"}</Link>
                  <p className="text-sm text-muted">{item.email || "No email"} · {item.trips} trip{item.trips === 1 ? "" : "s"}</p>
                </div>
                <p className="text-2xl font-semibold">{formatPence(item.amountPence)}</p>
              </div>
              <p className="mt-3 text-sm">{item.accountNumber ? `${item.bankName || "Bank"} · ${item.accountHolder || "Account"} · ${sortLabel(item.sortCode)} · ${item.accountNumber}` : "Bank details are not saved yet."}</p>
              <button type="button" disabled={pending === item.partnerId || !item.accountNumber} onClick={() => void pay(item.partnerId)} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === item.partnerId ? "Confirming…" : "Confirm payment"}</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
