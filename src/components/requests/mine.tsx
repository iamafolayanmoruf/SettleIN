"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { requestIsOpen, requestKindLabel, type ServiceKind, type ServiceRequest } from "@/lib/requests/shared";

function when(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function MyServiceRequests({ kind }: { kind?: ServiceKind }) {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    const response = await fetch("/api/requests");
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
    setRequests(body.requests ?? []);
  }

  useEffect(() => {
    void load().catch((reason: Error) => setError(reason.message));
  }, []);

  const visible = (requests ?? []).filter((item) => !kind || item.kind === kind);
  const current = visible.find((item) => item.id === openId) ?? null;

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!current || !requestIsOpen(current.status) || !draft.trim()) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, message: draft.trim() }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message || "The message could not be sent.");
      return;
    }
    setDraft("");
    await load().catch((reason: Error) => setError(reason.message));
  }

  if (error && !requests) return <p className="text-sm text-danger">{error}</p>;
  if (!requests) return <p className="text-sm text-muted">Loading your requests…</p>;
  if (visible.length === 0) return null;

  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-semibold">Your chats</h2>
      <p className="text-sm text-muted">Open a request to read the conversation. Ended chats stay here for reference.</p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <ul className="grid gap-3">
        {visible.map((item) => {
          const open = current?.id === item.id;
          const name = item.fullName || "You";
          const messages = item.messages.length > 0 ? item.messages : [{ id: "opening", role: "user" as const, name, body: item.summary || item.title, createdAt: item.createdAt }];
          return (
            <li key={item.id} className="rounded-[1.5rem] border border-border bg-surface p-5">
              <button type="button" className="w-full text-left" onClick={() => setOpenId(open ? "" : item.id)}>
                <p className="text-sm font-semibold text-primary">{item.kind === "support" ? item.title : requestKindLabel(item.kind)}{requestIsOpen(item.status) ? "" : " · Completed"}</p>
                <p className="mt-1 text-sm text-muted">{item.summary}</p>
              </button>
              <Link href={`/dashboard/requests/${item.id}`} className="mt-2 inline-flex text-xs font-semibold text-primary">Open details</Link>
              {open ? (
                <div className="mt-4 grid gap-3">
                  <ol className="grid gap-3">
                    {messages.map((message) => (
                      <li key={message.id || message.createdAt} className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === "admin" ? "bg-emerald-50 text-emerald-950" : "ml-auto bg-card"}`}>
                        <p className="text-xs font-semibold">{message.role === "admin" ? message.name : name}</p>
                        <p className="mt-1">{message.body}</p>
                        <p className="mt-1 text-[11px] text-muted">{when(message.createdAt)}</p>
                      </li>
                    ))}
                  </ol>
                  {!requestIsOpen(item.status) ? <p className="text-sm text-muted">This chat has ended. You can still read it.{item.completionSummary ? ` ${item.completionSummary}` : ""}</p> : (
                    <form onSubmit={(event) => void send(event)} className="grid gap-2">
                      <textarea value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-20 rounded-xl border border-border bg-background px-3 py-2 text-sm" placeholder="Write a reply" />
                      <button type="submit" disabled={pending || draft.trim().length === 0} className="min-h-10 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending ? "Sending…" : "Send"}</button>
                    </form>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
