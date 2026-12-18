"use client";

import { useEffect, useState } from "react";
import { formatPence } from "@/lib/pickup/money";

type Item = {
  bookingId: string;
  amountPence: number;
  status: string;
  payoutOn: string | null;
  completedAt: string;
  summary: string;
};

type Balance = {
  pendingPence: number;
  availablePence: number;
  paidPence: number;
  nextFriday: string;
  items: Item[];
};

const empty: Balance = { pendingPence: 0, availablePence: 0, paidPence: 0, nextFriday: "", items: [] };

function fridayLabel(value: string) {
  if (!value) return "Friday";
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(date);
}

function statusLabel(status: string) {
  if (status === "available") return "Active";
  if (status === "paid") return "Paid";
  return "Pending";
}

export function DriverBalances({ variant }: { variant: "cards" | "earnings" | "payouts" }) {
  const [balance, setBalance] = useState<Balance>(empty);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/partner/earnings")
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { balance?: Balance; message?: string } | null;
        if (!response.ok || !body?.balance) {
          setMessage(body?.message || "Earnings could not be loaded.");
          return;
        }
        setBalance({ ...empty, ...body.balance, items: body.balance.items ?? [] });
      })
      .catch(() => setMessage("Earnings could not be loaded."));
  }, []);

  const tiles = [
    ["Pending", formatPence(balance.pendingPence)],
    ["Available", formatPence(balance.availablePence)],
    ["Paid", formatPence(balance.paidPence)],
    ["Next Friday payout", fridayLabel(balance.nextFriday)],
  ];

  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <ul className={`grid gap-3 ${variant === "cards" ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
        {tiles.map(([label, value]) => (
          <li key={label} className="rounded-[1.35rem] border border-border bg-surface p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
          </li>
        ))}
      </ul>
      {variant === "cards" ? null : (
        <div className="rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="font-semibold">{variant === "payouts" ? "Payouts" : "Trips"}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">A delivered trip stays pending until the Support Team confirms it. Confirmed funds become available, and SettlingIN pays available funds every Friday.</p>
          {balance.items.length === 0 ? <p className="mt-4 text-sm text-muted">No trip payments yet.</p> : (
            <ul className="mt-4 grid gap-2">
              {balance.items.map((item) => (
                <li key={item.bookingId} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-card px-4 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{item.summary || "Airport pickup"}</span>
                    <span className="mt-1 block text-muted">{statusLabel(item.status)}{item.payoutOn ? ` · ${fridayLabel(item.payoutOn)}` : ""}</span>
                  </span>
                  <span className="font-semibold">{formatPence(item.amountPence)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
