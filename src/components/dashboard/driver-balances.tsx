"use client";

import { useEffect, useState } from "react";
import { formatPence } from "@/lib/pickup/money";

type Item = {
  bookingId: string;
  reference?: string;
  amountPence: number;
  grossPence?: number;
  commissionPence?: number;
  tipPence?: number;
  tripEarningsPence?: number;
  status: string;
  payoutOn: string | null;
  paidAt?: string | null;
  payoutReference?: string;
  completedAt: string;
  pickup?: string;
  destination?: string;
  summary: string;
};

type Balance = {
  pendingPence: number;
  availablePence: number;
  paidPence: number;
  tipsPence?: number;
  completedTrips?: number;
  nextFriday: string;
  items: Item[];
};

const empty: Balance = { pendingPence: 0, availablePence: 0, paidPence: 0, tipsPence: 0, completedTrips: 0, nextFriday: "", items: [] };

function whenLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function payoutLabel(status: string) {
  if (status === "paid") return "Paid";
  if (status === "processing") return "Processing";
  return "Pending";
}

export function DriverBalances({ variant }: { variant: "cards" | "earnings" | "payouts" }) {
  const [balance, setBalance] = useState<Balance>(empty);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch("/api/partner/earnings");
        const body = (await response.json().catch(() => null)) as { balance?: Balance; message?: string } | null;
        if (cancelled) return;
        if (!response.ok || !body?.balance) {
          setMessage(body?.message || "Earnings could not be loaded.");
          return;
        }
        setMessage("");
        setBalance({ ...empty, ...body.balance, items: body.balance.items ?? [] });
      } catch {
        if (!cancelled) setMessage("Earnings could not be loaded.");
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const latestPaid = balance.items.find((item) => item.status === "paid" && item.paidAt);
  const tiles = [
    ["Pending Earnings", formatPence(balance.pendingPence)],
    ["Completed Earnings", formatPence(balance.paidPence)],
    ["Total Tips", formatPence(balance.tipsPence ?? 0)],
    ["Total Completed Trips", String(balance.completedTrips ?? balance.items.length)],
  ];

  return (
    <div className="grid gap-4">
      {message ? <p className="text-sm text-muted">{message}</p> : null}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([label, value]) => (
          <li key={label} className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
          </li>
        ))}
      </ul>
      {latestPaid?.paidAt ? <p className="text-sm text-muted">Last payment {whenLabel(latestPaid.paidAt)}</p> : null}
      {variant === "cards" ? null : (
        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold">{variant === "payouts" ? "Payouts" : "Earnings"}</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Trip earnings stay pending until SettlingIN pays them. Tips are included in full.</p>
          {balance.items.length === 0 ? <p className="mt-4 text-sm text-muted">No trip payments yet.</p> : (
            <ul className="mt-4 grid grid-cols-1 gap-3 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3">
              {balance.items.map((item) => (
                <li key={item.bookingId} className="rounded-2xl bg-card px-4 py-3 text-sm">
                  <p className="font-semibold">{item.reference || item.summary || "Airport pickup"}</p>
                  <p className="mt-1 text-muted">{item.completedAt ? whenLabel(item.completedAt) : ""}</p>
                  <p className="mt-1 text-muted">{item.pickup || "Airport"} → {item.destination || "Destination"}</p>
                  <p className="mt-2">Gross Trip Fare {formatPence(item.grossPence ?? item.tripEarningsPence ?? item.amountPence)}</p>
                  <p>Platform Commission {formatPence(item.commissionPence ?? 0)}</p>
                  <p>Tips {formatPence(item.tipPence ?? 0)}</p>
                  <p className="mt-2 font-semibold">Net Earnings {formatPence(item.amountPence)}</p>
                  <p className="mt-1 text-muted">{payoutLabel(item.status)}{item.paidAt ? ` · ${whenLabel(item.paidAt)}` : ""}{item.payoutReference ? ` · ${item.payoutReference}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
