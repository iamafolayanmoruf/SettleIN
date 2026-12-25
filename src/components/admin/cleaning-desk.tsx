"use client";

import { useEffect, useMemo, useState } from "react";
import { cleaningStatusLabel, cleaningStatuses, durationLabel, formatPounds } from "@/lib/cleaning/catalog";
import type { CleaningBooking } from "@/lib/cleaning/store";

type Cleaner = { id: string; name: string; businessName: string; hourlyPence: number; cities: string[]; rating: number };

export function CleaningDesk() {
  const [bookings, setBookings] = useState<CleaningBooking[]>([]);
  const [cleaners, setCleaners] = useState<Cleaner[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [cleanerId, setCleanerId] = useState("");
  const [cleanerName, setCleanerName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [amount, setAmount] = useState("");
  const [hours, setHours] = useState("2");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [arrival, setArrival] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [nextStatus, setNextStatus] = useState("");

  async function load() {
    const response = await fetch("/api/admin/cleaning");
    const body = (await response.json()) as { bookings?: CleaningBooking[]; cleaners?: Cleaner[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Cleaner requests could not be loaded.");
      return;
    }
    setBookings(body.bookings ?? []);
    setCleaners(body.cleaners ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => bookings.filter((item) => {
    const haystack = `${item.fullName} ${item.address} ${item.city} ${item.postcode} ${item.reference}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!status || item.status === status);
  }), [bookings, query, status]);
  const current = bookings.find((item) => item.id === selected) ?? null;

  async function assign() {
    if (!current) return;
    const response = await fetch("/api/admin/cleaning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "assign", id: current.id, cleanerId, cleanerName, companyName, amountPounds: amount, durationHours: Number(hours), date, time, note, arrivalTime: arrival }),
    });
    const body = (await response.json()) as { message?: string };
    setMessage(body.message || "The quotation could not be sent.");
    if (response.ok) void load();
  }

  async function save() {
    if (!current) return;
    const response = await fetch("/api/admin/cleaning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", id: current.id, internalNotes, status: nextStatus || undefined }),
    });
    const body = (await response.json()) as { message?: string };
    setMessage(body.message || "The request could not be updated.");
    if (response.ok) void load();
  }

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Cleaner Requests</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Search requests, assign a cleaner, and send a quotation. Contact details are shared after payment.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, address, city, postcode, or request ID" className="min-h-12 rounded-2xl border border-border px-4" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-12 rounded-2xl border border-border px-4">
          <option value="">All statuses</option>
          {cleaningStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
        <ul className="grid gap-2">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => { setSelected(item.id); setCleanerId(item.cleanerId ?? ""); setCleanerName(item.cleanerName); setCompanyName(item.companyName); setAmount(item.amountPence ? (item.amountPence / 100).toFixed(2) : ""); setHours(String(item.durationHours)); setDate(item.preferredDate); setTime(item.preferredTime); setInternalNotes(item.internalNotes); setNextStatus(item.status); }} className="w-full rounded-2xl border border-border bg-surface p-4 text-left">
                <span className="block font-semibold">{item.reference}</span>
                <span className="mt-1 block text-sm text-muted">{item.fullName} · {item.city} {item.postcode}</span>
                <span className="mt-1 block text-sm">{cleaningStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
            <h2 className="text-lg font-semibold">{current.reference}</h2>
            <p>{current.fullName} · {current.email} · {current.phone}</p>
            <p>{current.address}</p>
            <p>{current.propertyType} · {current.bedrooms} bedrooms · {current.bathrooms} bathrooms</p>
            <p>{current.cleaningType} · {durationLabel(current.durationHours)} · {current.preferredDate} {current.preferredTime}</p>
            <p>{current.instructions || "No extra instructions."}</p>
            <p>Status: {cleaningStatusLabel(current.status)} · {current.amountPence ? formatPounds(current.amountPence) : "No price yet"}</p>
            <label className="grid gap-1 font-semibold">Assign a cleaner
              <select value={cleanerId} onChange={(event) => { setCleanerId(event.target.value); const cleaner = cleaners.find((item) => item.id === event.target.value); if (cleaner) { setCleanerName(cleaner.name); setCompanyName(cleaner.businessName); } }} className="min-h-11 rounded-xl border border-border px-3 font-normal">
                <option value="">Choose a registered cleaner</option>
                {cleaners.map((item) => <option key={item.id} value={item.id}>{item.name}{item.businessName ? ` · ${item.businessName}` : ""}</option>)}
              </select>
            </label>
            <input value={cleanerName} onChange={(event) => setCleanerName(event.target.value)} placeholder="Cleaner name" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={companyName} onChange={(event) => setCompanyName(event.target.value)} placeholder="Cleaning company" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="Total price in pounds" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={hours} onChange={(event) => setHours(event.target.value)} placeholder="Estimated duration in hours" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={date} onChange={(event) => setDate(event.target.value)} type="date" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={time} onChange={(event) => setTime(event.target.value)} type="time" className="min-h-11 rounded-xl border border-border px-3" />
            <input value={arrival} onChange={(event) => setArrival(event.target.value)} placeholder="Estimated arrival" className="min-h-11 rounded-xl border border-border px-3" />
            <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Additional quotation information" className="rounded-xl border border-border px-3 py-2" />
            <button type="button" onClick={() => void assign()} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-white">Send quotation</button>
            <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} placeholder="Internal notes" className="rounded-xl border border-border px-3 py-2" />
            <select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)} className="min-h-11 rounded-xl border border-border px-3">
              {cleaningStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <button type="button" onClick={() => void save()} className="min-h-11 rounded-xl border border-border px-4 font-semibold">Save notes and status</button>
            <p className="text-muted">Contact cleaning providers from the partner list, then assign the cleaner here.</p>
          </section>
        ) : <p className="text-sm text-muted">Choose a request to review the property and send a quotation.</p>}
      </div>
    </div>
  );
}
