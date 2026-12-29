"use client";

import { useState } from "react";

export function MessageCentre() {
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState("users");
  const [status, setStatus] = useState("all");
  const [city, setCity] = useState("");
  const [serviceCategory, setServiceCategory] = useState("");
  const [verification, setVerification] = useState("all");
  const [email, setEmail] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function send() {
    setPending(true);
    const response = await fetch("/api/admin/message-centre", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message, audience, status, city, serviceCategory, verification, email }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setConfirm(false);
    setNotice(body?.message || "The message could not be sent.");
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Message Centre</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Send one message to users, partners, administrators, or every account. In-app notifications are always saved. Email is optional.</p>
      </header>
      {notice ? <p className="text-sm font-semibold">{notice}</p> : null}
      <form className="grid gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm" onSubmit={(event) => { event.preventDefault(); setConfirm(true); }}>
        <label className="grid gap-1 text-sm font-semibold">Subject<input value={subject} onChange={(event) => setSubject(event.target.value)} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal" /></label>
        <label className="grid gap-1 text-sm font-semibold">Message<textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={5} className="rounded-2xl border border-border bg-background px-3 py-2 font-normal" /></label>
        <div className="grid gap-3 min-[768px]:grid-cols-2 min-[1200px]:grid-cols-3">
          <label className="grid gap-1 text-sm font-semibold">Recipients
            <select value={audience} onChange={(event) => setAudience(event.target.value)} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
              <option value="users">Users</option>
              <option value="partners">Partners</option>
              <option value="admins">Administrators</option>
              <option value="all">All Accounts</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="banned">Banned</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">City<input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Any city" className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal" /></label>
          <label className="grid gap-1 text-sm font-semibold">Service Category<input value={serviceCategory} onChange={(event) => setServiceCategory(event.target.value)} placeholder="Any category" className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal" /></label>
          <label className="grid gap-1 text-sm font-semibold">Verification Status
            <select value={verification} onChange={(event) => setVerification(event.target.value)} className="min-h-11 rounded-2xl border border-border bg-background px-3 font-normal">
              <option value="all">All</option>
              <option value="verified">Verified</option>
              <option value="unverified">Unverified</option>
              <option value="approved">Checks approved</option>
              <option value="pending">Under review</option>
            </select>
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={email} onChange={(event) => setEmail(event.target.checked)} /> Also send by email</label>
        <button type="submit" className="min-h-11 w-fit rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Create message</button>
      </form>
      {confirm ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div role="dialog" aria-modal="true" className="grid w-full max-w-md gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Send this message?</h2>
            <p className="text-sm leading-6 text-muted">The selected accounts will receive an in-app notification{email ? " and an email" : ""}.</p>
            <div className="flex gap-2">
              <button type="button" disabled={pending} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void send()}>{pending ? "Sending…" : "Confirm"}</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirm(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
