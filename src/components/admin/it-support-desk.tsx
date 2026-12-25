"use client";

import { useEffect, useMemo, useState } from "react";
import { itDeviceTypes, itSupportStatusLabel, itSupportStatuses, poundsFromPence } from "@/lib/it-support/catalog";
import type { ItSupportRequest, ItTechnician } from "@/lib/it-support/store";

export function ItSupportDesk() {
  const [requests, setRequests] = useState<ItSupportRequest[]>([]);
  const [technicians, setTechnicians] = useState<ItTechnician[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [deviceType, setDeviceType] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [appointmentAt, setAppointmentAt] = useState("");
  const [sessionLink, setSessionLink] = useState("");
  const [workNotes, setWorkNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [techEmail, setTechEmail] = useState("");
  const [techName, setTechName] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [quoteAmount, setQuoteAmount] = useState("");

  async function load() {
    const result = await fetch("/api/admin/it-support");
    const body = (await result.json()) as { requests?: ItSupportRequest[]; technicians?: ItTechnician[]; message?: string };
    if (!result.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests(body.requests ?? []);
    setTechnicians(body.technicians ?? []);
  }

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.reference} ${item.fullName} ${item.email} ${item.deviceType} ${item.status}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!status || item.status === status) && (!deviceType || item.deviceType === deviceType);
  }), [requests, query, status, deviceType]);
  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setAssignedTo(current.technicianEmail);
    setAppointmentAt(current.appointmentAt ? current.appointmentAt.slice(0, 16) : "");
    setSessionLink(current.sessionLink);
    setWorkNotes(current.workNotes);
    setInternalNotes(current.internalNotes);
    setReply("");
  }, [current]);

  async function act(payload: Record<string, unknown>) {
    const result = await fetch("/api/admin/it-support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(current ? { id: current.id, ...payload } : payload),
    });
    const body = (await result.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (result.ok ? "Saved." : "That update could not be saved."));
    if (result.ok) await load();
  }

  async function upload(file: File | null) {
    if (!current || !file) return;
    const started = await fetch("/api/admin/it-support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upload-url", id: current.id, fileName: file.name, fileSize: file.size }),
    });
    const startBody = (await started.json().catch(() => null)) as { signedUrl?: string; path?: string; message?: string } | null;
    if (!started.ok || !startBody?.signedUrl || !startBody.path) {
      setMessage(startBody?.message || "The file could not be uploaded.");
      return;
    }
    const put = await fetch(startBody.signedUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
    if (!put.ok) {
      setMessage("The file upload did not finish.");
      return;
    }
    await act({ action: "record-file", path: startBody.path, fileName: file.name, fileSize: file.size });
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Remote IT Support Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Only paid requests appear here. Assign a technician, review files, message the member, schedule the session, and quote any extra work.</p>
      </header>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void act({ action: "technician", email: techEmail, fullName: techName }); }}>
        <label className="grid gap-1 text-sm font-semibold">Technician name
          <input value={techName} onChange={(event) => setTechName(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 font-normal" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Technician email
          <input value={techEmail} onChange={(event) => setTechEmail(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 font-normal" />
        </label>
        <button type="submit" className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Add technician</button>
      </form>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Request ID, user, device type, or status" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All statuses</option>
          {itSupportStatuses.filter((item) => item.value !== "awaiting_payment").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={deviceType} onChange={(event) => setDeviceType(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All device types</option>
          {itDeviceTypes.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <ul className="grid gap-2">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left text-sm ${current?.id === item.id ? "border-primary" : "border-border"}`}>
                <span className="block font-semibold">{item.reference}</span>
                <span className="text-muted">{item.fullName} · {item.deviceType} · {itSupportStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5">
            <h2 className="text-xl font-semibold">{current.fullName}</h2>
            <p className="text-sm text-muted">{current.email} · {current.reference}</p>
            <p className="text-sm">{current.deviceType} · {current.deviceBrand} {current.deviceModel} · {current.operatingSystem}</p>
            <p className="text-sm leading-6">{current.description}</p>
            <div className="flex flex-wrap gap-3">
              {current.files.map((file) => <a key={file.id} href={`/api/it-support/files/${file.id}?admin=1`} className="text-sm font-semibold text-primary">{file.fileName}</a>)}
            </div>
            <label className="grid gap-1 text-sm font-semibold">Assign a technician
              <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                <option value="">Choose a technician</option>
                {technicians.filter((item) => item.status === "active").map((item) => <option key={item.email} value={item.email}>{item.fullName || item.email}</option>)}
              </select>
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "assign", email: assignedTo, name: technicians.find((item) => item.email === assignedTo)?.fullName || assignedTo })}>Assign technician</button>
            <label className="grid gap-1 text-sm font-semibold">Status
              <select value={current.status} onChange={(event) => void act({ action: "status", status: event.target.value })} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                {itSupportStatuses.filter((item) => item.value !== "awaiting_payment").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Appointment
              <input type="datetime-local" value={appointmentAt} onChange={(event) => setAppointmentAt(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Session link
              <input value={sessionLink} onChange={(event) => setSessionLink(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Work notes for the member
              <textarea value={workNotes} onChange={(event) => setWorkNotes(event.target.value)} rows={4} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Internal notes
              <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "save", appointmentAt, sessionLink, workNotes, internalNotes })}>Save session details</button>
            <label className="grid gap-1 text-sm font-semibold">Upload a document or guide
              <input type="file" accept=".jpg,.jpeg,.png,.pdf,.docx,.mp4" onChange={(event) => void upload(event.target.files?.[0] ?? null)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Message the user
              <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "reply", reply })}>Send message</button>
            {current.messages.map((item) => <p key={item.id} className="text-sm"><span className="font-semibold">{item.authorName}:</span> {item.body}</p>)}
            {current.quotes.map((quote) => (
              <div key={quote.id} className="grid gap-2 rounded-2xl border border-border p-4 text-sm">
                <p className="font-semibold">Extra work · {quote.status}{quote.amountPence ? ` · ${poundsFromPence(quote.amountPence)}` : ""}</p>
                <p>{quote.recommendation}</p>
                {quote.status === "recommended" ? (
                  <>
                    <textarea value={quoteText} onChange={(event) => setQuoteText(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2" placeholder="Quotation for the member" />
                    <input value={quoteAmount} onChange={(event) => setQuoteAmount(event.target.value)} placeholder="Amount in pounds" className="h-11 rounded-xl border border-border bg-background px-3" />
                    <button type="button" className="text-left font-semibold text-primary" onClick={() => void act({ action: "quote", quoteId: quote.id, description: quoteText, amountPounds: quoteAmount })}>Send quotation</button>
                  </>
                ) : null}
              </div>
            ))}
          </section>
        ) : <p className="text-sm text-muted">No paid Remote IT Support requests yet.</p>}
      </div>
    </div>
  );
}
