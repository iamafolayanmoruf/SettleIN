"use client";

import { useEffect, useMemo, useState } from "react";
import { assistantStatusLabel, formatPounds } from "@/lib/assistance/catalog";
import type { AssistantBooking } from "@/lib/assistance/store";

type Assistant = { id: string; name: string; hourlyPence: number; years: number; cities: string[] };

export function AssistanceDesk() {
  const [bookings, setBookings] = useState<AssistantBooking[]>([]);
  const [assistants, setAssistants] = useState<Assistant[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [assistantId, setAssistantId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [note, setNote] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  async function load() {
    const response = await fetch("/api/admin/assistance");
    const body = (await response.json()) as { bookings?: AssistantBooking[]; assistants?: Assistant[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setBookings(body.bookings ?? []);
    setAssistants(body.assistants ?? []);
  }

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => bookings.filter((item) => {
    const haystack = `${item.city} ${item.address} ${item.fullName} ${item.email} ${item.reference}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  }), [bookings, query]);
  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setAssistantId(current.assistantId ?? "");
    setAmount(current.amountPence ? String(current.amountPence / 100) : "");
    setDate(current.preferredDate);
    setTime(current.appointmentTime);
    setNote(current.userNote);
    setInternalNotes(current.internalNotes);
  }, [current]);

  async function sendQuote() {
    if (!current) return;
    const response = await fetch("/api/admin/assistance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "quote", id: current.id, assistantId, amountPounds: amount, date, time, note, internalNotes }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Quotation sent." : "The quotation could not be sent."));
    if (response.ok) await load();
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Personal Assistant Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Search by city, address, user, or request ID. Assign a Personal Assistant, set the price, add a note, and send the quotation. Contact details stay hidden until payment is verified.</p>
      </header>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search city, address, user, or request ID" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <ul className="grid gap-2">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left text-sm ${current?.id === item.id ? "border-primary" : "border-border"}`}>
                <span className="block font-semibold">{item.reference}</span>
                <span className="text-muted">{item.city} · {assistantStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 text-sm">
            <h2 className="text-xl font-semibold">{current.fullName}</h2>
            <p>{current.email} · {current.phone}</p>
            <p>{current.address}, {current.city}</p>
            <p>Preferred date: {current.preferredDate}</p>
            <p className="leading-6">{current.taskDescription}</p>
            <p>Status: {assistantStatusLabel(current.status)}{current.amountPence ? ` · ${formatPounds(current.amountPence)}` : ""}</p>
            <label className="grid gap-1 font-semibold">Assign a Personal Assistant
              <select value={assistantId} onChange={(event) => setAssistantId(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                <option value="">Choose a Personal Assistant</option>
                {assistants.map((item) => <option key={item.id} value={item.id}>{item.name}{item.cities.length ? ` · ${item.cities.join(", ")}` : ""}</option>)}
              </select>
            </label>
            <label className="grid gap-1 font-semibold">Service price in pounds
              <input value={amount} onChange={(event) => setAmount(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" inputMode="decimal" />
            </label>
            <label className="grid gap-1 font-semibold">Date
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Time
              <input value={time} onChange={(event) => setTime(event.target.value)} placeholder="For example, 10:00" className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Note for the user
              <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Internal notes
              <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            {current.paymentStatus !== "paid" ? <button type="button" className="text-left font-semibold text-primary" onClick={() => void sendQuote()}>Send quotation</button> : <p>Payment is confirmed. Contact details have been shared.</p>}
          </section>
        ) : <p className="text-sm text-muted">No Personal Assistant requests yet.</p>}
      </div>
    </div>
  );
}
