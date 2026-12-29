"use client";

import { useEffect, useMemo, useState } from "react";
import { formatPence } from "@/lib/pickup/money";

type RecordRow = {
  bookingId: string;
  reference: string;
  customer: string;
  driver: string;
  date: string;
  customerTotalPence: number;
  basePence: number;
  distancePence: number;
  airportFeePence: number;
  bookingFeePence: number;
  commissionPence: number;
  driverEarningsPence: number;
  tipPence: number;
  profitPence: number;
  paymentStatus: string;
  payoutStatus: string;
  refundStatus: string;
};

type EventRow = {
  id: string;
  reference: string;
  kind: string;
  at: string;
  userId: string;
  driverId: string;
  transactionReference: string;
  amountPence: number;
};

export function PickupFinanceRecords() {
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [query, setQuery] = useState("");
  const [driver, setDriver] = useState("");
  const [customer, setCustomer] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let stopped = false;
    const load = () => {
      void fetch("/api/admin/pickup-finance").then(async (response) => {
        const body = (await response.json().catch(() => null)) as { records?: RecordRow[]; events?: EventRow[]; message?: string } | null;
        if (stopped) return;
        if (!response.ok) {
          setMessage(body?.message || "Airport pickup finance could not be loaded.");
          return;
        }
        setMessage("");
        setRecords(body?.records ?? []);
        setEvents(body?.events ?? []);
      });
    };
    load();
    const timer = window.setInterval(load, 8000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, []);

  const visible = useMemo(() => records.filter((item) => {
    const haystack = `${item.reference} ${item.customer} ${item.driver}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase())
      && (!driver || item.driver.toLowerCase().includes(driver.trim().toLowerCase()))
      && (!customer || item.customer.toLowerCase().includes(customer.trim().toLowerCase()))
      && (!status || item.paymentStatus === status)
      && (!from || item.date >= from);
  }), [records, query, driver, customer, status, from]);

  function exportReport() {
    const rows = [["Reference", "Customer", "Driver", "Date", "Customer total", "Base fare", "Distance", "Airport fee", "Booking fee", "Commission", "Driver earnings", "Tips", "Profit", "Payment", "Payout", "Refund"]];
    for (const item of visible) {
      rows.push([item.reference, item.customer, item.driver, item.date, String(item.customerTotalPence), String(item.basePence), String(item.distancePence), String(item.airportFeePence), String(item.bookingFeePence), String(item.commissionPence), String(item.driverEarningsPence), String(item.tipPence), String(item.profitPence), item.paymentStatus, item.payoutStatus, item.refundStatus]);
    }
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "settlingin-pickup-finance.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Airport Pickup financial records</h2>
          <p className="text-sm text-muted">Customer fare, commission, driver earnings, tips, and SettlingIn profit.</p>
        </div>
        <button type="button" onClick={exportReport} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Export finance</button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search booking reference" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <input value={driver} onChange={(event) => setDriver(event.target.value)} placeholder="Filter by driver" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Filter by customer" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All payment statuses</option>
          <option value="Paid">Paid</option>
          <option value="Awaiting payment">Awaiting payment</option>
        </select>
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
      </div>
      {message ? <p className="text-sm text-danger">{message}</p> : null}
      {visible.length === 0 ? <p className="text-sm text-muted">No Airport Pickup financial records match these filters.</p> : visible.map((item) => (
        <article key={item.bookingId} className="rounded-2xl border border-border bg-surface p-4 text-sm">
          <p className="font-semibold">{item.reference} · {item.customer}</p>
          <p className="text-muted">{item.driver || "No driver"} · {item.date} · {item.paymentStatus}{item.payoutStatus ? ` · Payout ${item.payoutStatus}` : ""}{item.refundStatus ? ` · ${item.refundStatus}` : ""}</p>
          <p className="mt-2">Customer {formatPence(item.customerTotalPence)} · Base {formatPence(item.basePence)} · Distance {formatPence(item.distancePence)} · Airport {formatPence(item.airportFeePence)} · Booking fee {formatPence(item.bookingFeePence)}</p>
          <p>Commission {formatPence(item.commissionPence)} · Driver {formatPence(item.driverEarningsPence)} · Tips {formatPence(item.tipPence)} · Profit {formatPence(item.profitPence)}</p>
        </article>
      ))}
      <h3 className="mt-2 font-semibold">Financial audit trail</h3>
      {events.length === 0 ? <p className="text-sm text-muted">No financial events recorded yet.</p> : events.slice(0, 40).map((item) => (
        <p key={item.id} className="text-sm text-muted">{item.reference} · {item.kind.replaceAll("_", " ")} · {formatPence(item.amountPence)} · {item.transactionReference || "No reference"} · {new Date(item.at).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p>
      ))}
    </section>
  );
}
