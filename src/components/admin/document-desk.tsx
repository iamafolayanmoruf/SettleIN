"use client";

import { useEffect, useMemo, useState } from "react";
import { documentLanguages, documentRequestStatuses, documentServiceLabel, documentServiceTypes, documentStatusLabel } from "@/lib/documents/catalog";
import type { DocumentRequest } from "@/lib/documents/store";

type Staff = { email: string; full_name: string };

export function DocumentDesk() {
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [language, setLanguage] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [response, setResponse] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  async function load() {
    const result = await fetch("/api/admin/documents");
    const body = (await result.json()) as { requests?: DocumentRequest[]; staff?: Staff[]; message?: string };
    if (!result.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests(body.requests ?? []);
    setStaff(body.staff ?? []);
  }

  useEffect(() => { void load(); }, []);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.fullName} ${item.email} ${item.reference} ${item.documentType} ${item.documentTitle}`.toLowerCase();
    const day = item.createdAt.slice(0, 10);
    const languageMatch = !language || item.originalLanguage === language || item.targetLanguage === language;
    return haystack.includes(query.trim().toLowerCase())
      && (!status || item.status === status)
      && (!serviceType || item.serviceType === serviceType)
      && languageMatch
      && (!from || day >= from)
      && (!to || day <= to);
  }), [requests, query, status, serviceType, language, from, to]);
  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setResponse(current.response);
    setInternalNotes(current.internalNotes);
    setAssignedTo(current.assignedTo);
    setReply("");
  }, [current]);

  async function act(payload: Record<string, unknown>) {
    if (!current) return;
    const result = await fetch("/api/admin/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, ...payload }),
    });
    const body = (await result.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (result.ok ? "Saved." : "That update could not be saved."));
    if (result.ok) await load();
  }

  async function upload(file: File | null) {
    if (!current || !file) return;
    const started = await fetch("/api/admin/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upload-url", id: current.id, fileName: file.name, fileSize: file.size, contentType: file.type || "application/octet-stream" }),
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
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Document Translation Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Paid requests enter this queue. Review the document, assign it, upload the completed translation or explanation, and send it to the member. Documents stay private to authorised administrators.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, request ID, or document type" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All statuses</option>
          {documentRequestStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={serviceType} onChange={(event) => setServiceType(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All service types</option>
          {documentServiceTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <select value={language} onChange={(event) => setLanguage(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All languages</option>
          {documentLanguages.map((item) => <option key={item}>{item}</option>)}
        </select>
        <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <ul className="grid gap-2">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left text-sm ${current?.id === item.id ? "border-primary" : "border-border"}`}>
                <span className="block font-semibold">{item.documentTitle}</span>
                <span className="text-muted">{item.reference} · {documentStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5">
            <h2 className="text-xl font-semibold">{current.fullName}</h2>
            <p className="text-sm text-muted">{current.email} · {current.reference}</p>
            <p className="text-sm">{documentServiceLabel(current.serviceType)}{current.serviceOther ? ` · ${current.serviceOther}` : ""}</p>
            <p className="text-sm">{current.documentType} · {current.documentTitle}</p>
            {current.originalLanguage ? <p className="text-sm">{current.originalLanguage} to {current.targetLanguage}</p> : null}
            {current.instructions ? <p className="text-sm leading-6">{current.instructions}</p> : null}
            <div className="flex flex-wrap gap-3">
              {current.files.map((file) => <a key={file.id} href={`/api/documents/files/${file.id}?admin=1`} className="text-sm font-semibold text-primary">{file.kind === "source" ? "Download uploaded document" : `Download ${file.fileName}`}</a>)}
            </div>
            <label className="grid gap-1 text-sm font-semibold">Assign to team member
              <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                <option value="">Unassigned</option>
                {staff.map((item) => <option key={item.email} value={item.email}>{item.full_name || item.email}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Status
              <select value={current.status} onChange={(event) => void act({ action: "status", status: event.target.value })} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                {documentRequestStatuses.filter((item) => item.value !== "payment_pending").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Response for the member
              <textarea value={response} onChange={(event) => setResponse(event.target.value)} rows={5} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" placeholder="Translation notes, explanation, deadlines, and recommendations." />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Internal notes
              <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "save", assignedTo, assignedName: staff.find((item) => item.email === assignedTo)?.full_name || assignedTo, response, internalNotes })}>Save notes</button>
            <label className="grid gap-1 text-sm font-semibold">Upload completed work
              <input type="file" accept=".pdf,.docx,.txt" onChange={(event) => void upload(event.target.files?.[0] ?? null)} />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "send" })}>Send to user</button>
            <label className="grid gap-1 text-sm font-semibold">Reply to user
              <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "reply", reply })}>Send reply</button>
          </section>
        ) : <p className="text-sm text-muted">No document requests yet.</p>}
      </div>
    </div>
  );
}
