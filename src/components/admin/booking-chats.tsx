"use client";

import { useEffect, useMemo, useState } from "react";
import { RequestChat } from "./request-desk";
import { requestKindLabel, type ServiceRequest } from "@/lib/requests/shared";

function day(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function label(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function BookingChats() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [date, setDate] = useState("");
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("Loading ended chats…");

  useEffect(() => {
    void fetch("/api/admin/requests?kind=closed")
      .then(async (response) => {
        const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
        if (!response.ok) {
          setMessage(body.message || "Ended chats could not be loaded.");
          return;
        }
        setRequests(body.requests ?? []);
        setMessage(body.message || "");
      })
      .catch(() => setMessage("Ended chats could not be loaded."));
  }, []);

  const visible = useMemo(() => requests.filter((item) => {
    const person = (item.fullName || "").toLowerCase();
    const mail = (item.email || "").toLowerCase();
    const on = day(item.closedAt || item.createdAt);
    return person.includes(name.trim().toLowerCase()) && mail.includes(email.trim().toLowerCase()) && (!date || on === date) && (!kind || item.kind === kind);
  }), [requests, name, email, date, kind]);
  const current = visible.find((item) => item.id === selected) ?? null;

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Past Request Inbox</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Finished requests land here. Filter by request type, full name, date, or email to open one again.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select value={kind} onChange={(event) => { setKind(event.target.value); setSelected(""); }} aria-label="Filter by request type" className="min-h-12 rounded-2xl border border-border bg-surface px-4">
          <option value="">All requests</option>
          <option value="accommodation">Accommodation Request</option>
          <option value="job">Job Request</option>
          <option value="pickup">Airport Pickup Request</option>
          <option value="driving">Driving Lesson</option>
          <option value="assistance">Personal assistant</option>
          <option value="removals">Removals and Relocation Van Services</option>
          <option value="translation">Document Translation</option>
          <option value="citizenship">UK Citizenship & Life in the UK Test Preparation</option>
          <option value="cleaning">Cleaning Services</option>
          <option value="remote_software">Remote IT Support & Device Assistance</option>
          <option value="career_transition">Career Transition Support</option>
          <option value="skills">Skills Development & Learn a New Skill</option>
        </select>
        <input value={name} onChange={(event) => setName(event.target.value)} aria-label="Filter by full name" placeholder="Full name" className="min-h-12 rounded-2xl border border-border bg-surface px-4" />
        <input value={email} onChange={(event) => setEmail(event.target.value)} aria-label="Filter by email" placeholder="Email" className="min-h-12 rounded-2xl border border-border bg-surface px-4" />
        <input value={date} onChange={(event) => setDate(event.target.value)} aria-label="Filter by date" type="date" className="min-h-12 rounded-2xl border border-border bg-surface px-4" />
      </div>
      {visible.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm text-muted">{requests.length === 0 ? message || "No ended chats yet." : "Nothing matches those filters."}</p> : (
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <ul className="grid content-start gap-2">
            {visible.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-4 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                  <p className="text-sm font-semibold">{item.fullName || "Member"}</p>
                  <p className="text-sm text-muted">{item.email || "No email"}</p>
                  <p className="mt-1 text-xs font-semibold text-primary">{requestKindLabel(item.kind)} · {label(item.closedAt || item.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
          {current ? <RequestChat request={current} ended /> : <p className="text-sm text-muted">Choose a chat to read it.</p>}
        </div>
      )}
    </div>
  );
}
