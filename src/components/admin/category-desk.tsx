"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { categoryCatalog, fieldValue, type RequestCategory } from "@/lib/requests/catalog";
import { requestIsOpen, type ServiceRequest } from "@/lib/requests/shared";
import { RequestChat } from "./request-desk";

function when(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

const statuses = [
  { value: "", label: "All open" },
  { value: "submitted", label: "Submitted" },
  { value: "in_progress", label: "In progress" },
  { value: "replied", label: "Replied" },
];

export function CategoryDesk({ kind, initial = [], hint = "" }: { kind: RequestCategory; initial?: ServiceRequest[]; hint?: string }) {
  const category = categoryCatalog[kind];
  const [requests, setRequests] = useState<ServiceRequest[]>(initial.filter((item) => requestIsOpen(item.status)));
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState(hint);
  const [confirming, setConfirming] = useState(false);
  const [summary, setSummary] = useState("");
  const [assignee, setAssignee] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/admin/requests?kind=${kind}`);
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests((body.requests ?? []).filter((item) => item.kind === kind && requestIsOpen(item.status)));
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.id} ${item.fullName} ${item.email} ${item.summary} ${Object.values(item.details).join(" ")}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!status || item.status === status);
  }), [requests, query, status]);
  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

  async function act(action: string, payload: Record<string, string> = {}) {
    if (!current) return;
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, action, ...payload }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That update could not be saved."));
    if (!response.ok) return;
    if (action === "complete") {
      setConfirming(false);
      setSummary("");
      setSelected("");
    }
    await load();
  }

  return (
    <div className="grid gap-4">
      <header>
        <p className="text-xs font-semibold tracking-wide text-muted">SUPPORT TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">{category.deskTitle}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">New {category.label.toLowerCase()} requests arrive here on their own. Other request types stay in their own sections.</p>
      </header>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, or request ID" className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          {statuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      {message ? <p className="text-sm font-medium">{message}</p> : null}
      {visible.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm text-muted">No {category.label.toLowerCase()} requests match.</p> : (
        <div className="grid items-start gap-4 xl:grid-cols-[0.8fr_1.2fr]">
          <ul className="grid content-start gap-2">
            {visible.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => { setSelected(item.id); setAssignee(item.assignee); setConfirming(false); }} className={`w-full rounded-2xl border p-4 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                  <p className="text-sm font-semibold">{item.fullName || "Member"}</p>
                  <p className="text-xs text-muted">{item.id}</p>
                  <p className="mt-1 text-xs font-semibold text-primary">{item.status.replaceAll("_", " ")} · {when(item.createdAt)}</p>
                </button>
              </li>
            ))}
          </ul>
          {current ? (
            <div className="grid gap-4">
              <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
                <div>
                  <h2 className="text-lg font-semibold">{current.fullName || "Member"}</h2>
                  <p className="text-sm text-muted">{current.email || "No email"}{current.details.phone ? ` · ${current.details.phone}` : ""}</p>
                  <p className="mt-1 text-xs text-muted">Request {current.id} · submitted {when(current.createdAt)}</p>
                </div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  {category.fields.map((field) => (
                    <div key={field.key}>
                      <dt className="text-xs font-semibold text-muted">{field.label}</dt>
                      <dd className="text-sm">{fieldValue(current.details, field.key)}</dd>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="grid gap-1 text-xs font-semibold">Assigned support
                    <input value={assignee} onChange={(event) => setAssignee(event.target.value)} className="h-10 rounded-xl border border-border px-3 text-sm font-medium" />
                  </label>
                  <button type="button" className="h-10 rounded-xl border border-border px-3 text-xs font-semibold" onClick={() => void act("assign", { assignee })}>Save assignment</button>
                  <label className="grid gap-1 text-xs font-semibold">Status
                    <select value={current.status} onChange={(event) => void act("status", { status: event.target.value })} className="h-10 rounded-xl border border-border px-3 text-sm">
                      <option value="submitted">Submitted</option>
                      <option value="in_progress">In progress</option>
                      <option value="replied">Replied</option>
                    </select>
                  </label>
                </div>
                <ol className="grid gap-2 text-sm">
                  <li><span className="font-semibold">Submitted</span> <span className="text-muted">{when(current.createdAt)}</span></li>
                  {current.repliedAt ? <li><span className="font-semibold">Support replied</span> <span className="text-muted">{when(current.repliedAt)}</span></li> : null}
                  {current.messages.map((item) => <li key={item.id}><span className="font-semibold">{item.name}</span> <span className="text-muted">{when(item.createdAt)}</span></li>)}
                </ol>
                {confirming ? (
                  <div className="grid gap-3 rounded-2xl border border-border bg-card p-4">
                    <p className="text-sm font-semibold">Are you sure you want to complete this request?</p>
                    <p className="text-sm text-muted">The chat closes, the status becomes Completed, and the full record is saved to this member&apos;s history.</p>
                    <label className="grid gap-1 text-xs font-semibold">Completion summary
                      <textarea value={summary} onChange={(event) => setSummary(event.target.value)} className="min-h-20 rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium" />
                    </label>
                    <div className="flex gap-2">
                      <button type="button" className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act("complete", { summary, assignee })}>Complete request</button>
                      <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirming(false)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="h-10 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setConfirming(true)}>Complete request</button>
                )}
              </section>
              <RequestChat request={current} onSend={async (text) => { await sendReply(current.id, text, setMessage, load); }} />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

async function sendReply(id: string, text: string, setMessage: (value: string) => void, load: () => Promise<void>) {
  const response = await fetch("/api/admin/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, reply: text }),
  });
  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  setMessage(body?.message || (response.ok ? "Reply sent." : "The reply could not be sent."));
  if (!response.ok) throw new Error(body?.message || "The reply could not be sent.");
  await load();
}
