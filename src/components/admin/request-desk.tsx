"use client";

import { useEffect, useRef, useState } from "react";
import type { ServiceKind, ServiceRequest } from "@/lib/requests/shared";
import { requestIsOpen, requestKindLabel } from "@/lib/requests/shared";

function when(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function RequestChat({ request, ended = false, onSend, onClose }: { request: ServiceRequest; ended?: boolean; onSend?: (message: string) => Promise<void>; onClose?: () => Promise<void> }) {
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState("");
  const name = request.fullName || "Member";
  const messages = request.messages.length > 0 ? request.messages : [{ id: "opening", role: "user" as const, name, body: request.summary || request.title, createdAt: request.createdAt }];

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!onSend || !draft.trim()) return;
    setPending("send");
    try {
      await onSend(draft.trim());
      setDraft("");
    } finally {
      setPending("");
    }
  }

  return (
    <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
      <header>
        <h2 className="text-lg font-semibold">{name}</h2>
        <p className="text-sm text-muted">{request.email || "No email on the request"}</p>
        <p className="mt-1 text-xs font-semibold text-primary">{requestKindLabel(request.kind)} · {when(request.createdAt)}</p>
      </header>
      <ol className="grid max-h-[28rem] gap-3 overflow-y-auto">
        {messages.map((message) => (
          <li key={message.id || message.createdAt} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "admin" ? "ml-auto bg-primary text-primary-foreground" : "bg-card"}`}>
            <p className="text-xs font-semibold">{message.name}</p>
            <p className="mt-1">{message.body}</p>
            <p className={`mt-1 text-[11px] ${message.role === "admin" ? "text-primary-foreground/80" : "text-muted"}`}>{when(message.createdAt)}</p>
          </li>
        ))}
      </ol>
      {ended ? <p className="text-sm text-muted">This chat has ended. It stays here for reference.</p> : null}
      {onSend ? (
        <form onSubmit={(event) => void send(event)} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">Reply
            <textarea className="min-h-24 rounded-xl border border-border bg-background px-3 py-2" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a reply" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending !== "" || draft.trim().length === 0} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending === "send" ? "Sending…" : "Send"}</button>
            {onClose ? <button type="button" disabled={pending !== ""} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold" onClick={() => { setPending("close"); void onClose().finally(() => setPending("")); }}>{pending === "close" ? "Ending…" : "End chat"}</button> : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}

export function RequestDesk({ kind, title, initial = [], hint = "" }: { kind?: ServiceKind; title: string; initial?: ServiceRequest[]; hint?: string }) {
  const [requests, setRequests] = useState<ServiceRequest[]>(initial.filter((item) => requestIsOpen(item.status)));
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState(hint);
  const [pending, setPending] = useState(false);
  const ended = useRef(new Set<string>());
  const ticket = useRef(0);

  async function load() {
    const mine = ++ticket.current;
    const response = await fetch(kind ? `/api/admin/requests?kind=${kind}` : "/api/admin/requests");
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (mine !== ticket.current) return;
    if (!response.ok) {
      if (requests.length === 0) setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests((body.requests ?? []).filter((item) => requestIsOpen(item.status) && !ended.current.has(item.id)));
    if (body.message && ended.current.size === 0) setMessage(body.message);
  }

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, [kind]);

  const current = requests.find((item) => item.id === selected) ?? requests[0] ?? null;

  async function send(text: string) {
    if (!current) return;
    setPending(true);
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, reply: text }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    setMessage(body.message || (response.ok ? "Reply sent." : "The reply could not be sent."));
    if (!response.ok) throw new Error(body.message || "The reply could not be sent.");
    await load();
  }

  async function closeChat() {
    if (!current) return;
    const id = current.id;
    setPending(true);
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "close" }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    if (!response.ok) {
      setMessage(body.message || "The chat could not be ended.");
      return;
    }
    ended.current.add(id);
    ticket.current += 1;
    setRequests((items) => items.filter((item) => item.id !== id));
    setSelected("");
    setMessage("Chat ended. It has left this page and is in Past Request Inbox.");
    window.dispatchEvent(new Event("settlingin-admin-alerts"));
  }

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">New requests appear here. End chat removes it from this page and keeps it in Past Request Inbox.</p>
      </header>
      {message && requests.length > 0 ? <p className="text-sm font-semibold">{message}</p> : null}
      {pending ? <p className="text-sm text-muted">Saving…</p> : null}
      {requests.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm text-muted">{message || "No open requests."}</p> : (
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <ul className="grid content-start gap-2">
            {requests.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-4 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                  <p className="text-sm font-semibold">{item.fullName || "Member"}</p>
                  <p className="text-sm text-muted">{item.email || "No email"}</p>
                  <p className="mt-1 text-xs font-semibold text-primary">{item.title}</p>
                  {item.summary ? <p className="mt-1 line-clamp-3 text-sm leading-6">{item.summary}</p> : null}
                </button>
              </li>
            ))}
          </ul>
          {current ? <RequestChat request={current} onSend={send} onClose={closeChat} /> : null}
        </div>
      )}
    </div>
  );
}
