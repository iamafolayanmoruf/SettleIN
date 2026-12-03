"use client";

import { useEffect, useState } from "react";
import type { ServiceKind, ServiceRequest } from "@/lib/requests/shared";

const labels: Record<string, string> = {
  submitted: "New",
  in_progress: "In progress",
  replied: "Replied",
  completed: "Completed",
};

export function RequestDesk({ kind, title, initial = [], hint = "" }: { kind?: ServiceKind; title: string; initial?: ServiceRequest[]; hint?: string }) {
  const [requests, setRequests] = useState<ServiceRequest[]>(initial);
  const [selected, setSelected] = useState("");
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState("replied");
  const [message, setMessage] = useState(hint);
  const [pending, setPending] = useState(false);

  async function load() {
    const response = await fetch(kind ? `/api/admin/requests?kind=${kind}` : "/api/admin/requests");
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!response.ok) {
      if (initial.length === 0) setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    const next = body.requests ?? [];
    if (next.length > 0 || initial.length === 0) setRequests(next);
    if (body.message && next.length === 0) setMessage(body.message);
  }

  useEffect(() => {
    void load();
  }, [kind]);

  const current = requests.find((item) => item.id === selected) ?? requests[0] ?? null;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!current) return;
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, reply, status }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    setMessage(body.message || (response.ok ? "Reply sent." : "The reply could not be sent."));
    if (response.ok) {
      setReply("");
      await load();
    }
  }

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Every request sent by a member is listed here. Write a reply and the member sees it in My bookings, with a link to continue.</p>
      </header>
      {message && requests.length > 0 ? <p className="text-sm font-semibold">{message}</p> : null}
      {requests.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm text-muted">{message || "No requests yet."}</p> : (
        <div className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
          <ul className="grid gap-2">
            {requests.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => { setSelected(item.id); setReply(item.adminReply); setStatus(item.adminReply ? item.status : "replied"); }} className={`w-full rounded-2xl border p-4 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                  <p className="text-sm font-semibold">{item.title} · {item.email || "Member"}</p>
                  <p className="mt-1 text-sm text-muted">{item.summary || "No details"}</p>
                  <p className="mt-1 text-xs font-semibold text-primary">{labels[item.status] || item.status}{item.adminReply ? " · Reply saved" : ""}</p>
                </button>
              </li>
            ))}
          </ul>
          {current ? (
            <form onSubmit={(event) => void send(event)} className="grid gap-3 self-start rounded-[1.5rem] border border-border bg-surface p-5">
              <h2 className="text-lg font-semibold">{current.title}</h2>
              <p className="text-sm text-muted">{current.email || "No email on the request"} · {current.createdAt.slice(0, 16).replace("T", " ")}</p>
              <p className="text-sm leading-6">{current.summary}</p>
              <label className="grid gap-1 text-sm font-medium">Status
                <select className="min-h-11 rounded-xl border border-border bg-background px-3" value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="in_progress">In progress</option>
                  <option value="replied">Replied</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">Reply to the user
                <textarea className="min-h-28 rounded-xl border border-border bg-background px-3 py-2" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Tell them what to do next" />
              </label>
              <button type="submit" disabled={pending} className="min-h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending ? "Sending…" : "Send reply"}</button>
            </form>
          ) : null}
        </div>
      )}
    </div>
  );
}
