"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { categoryCatalog, fieldValue, requestCategories, type RequestCategory } from "@/lib/requests/catalog";
import { requestIsOpen, requestKindLabel, type ServiceRequest } from "@/lib/requests/shared";

function when(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function RequestHistory() {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<RequestCategory>("accommodation");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    void fetch("/api/requests")
      .then(async (response) => {
        const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
        if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
        setRequests(body.requests ?? []);
      })
      .catch((reason: Error) => setError(reason.message));
  }, []);

  const visible = useMemo(() => (requests ?? []).filter((item) => item.kind === category), [requests, category]);
  const config = categoryCatalog[category];

  return (
    <section className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">My requests</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Each category keeps its own history. Completed requests stay here with the conversation, documents, and the support team&apos;s summary.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {requestCategories.map((item) => (
          <button key={item} type="button" onClick={() => { setCategory(item); setOpenId(""); }} className={`h-10 rounded-full px-4 text-sm font-semibold ${category === item ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>
            {categoryCatalog[item].label}
          </button>
        ))}
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {!requests ? <p className="text-sm text-muted">Loading your requests…</p> : null}
      {requests && visible.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm text-muted">No {config.label.toLowerCase()} requests yet.</p> : null}
      <ul className="grid gap-3">
        {visible.map((item) => {
          const open = openId === item.id;
          const finished = !requestIsOpen(item.status);
          const history = item.history;
          const messages = history?.conversation.length ? history.conversation : item.messages;
          return (
            <li key={item.id} className="rounded-[1.5rem] border border-border bg-surface p-5">
              <button type="button" className="w-full text-left" onClick={() => setOpenId(open ? "" : item.id)}>
                <p className="text-sm font-semibold">{requestKindLabel(item.kind)} · {finished ? "Completed" : item.status.replaceAll("_", " ")}</p>
                <p className="mt-1 text-sm text-muted">{item.summary || "No summary yet"}</p>
                <p className="mt-1 text-xs text-muted">{item.id} · {when(item.createdAt)}</p>
              </button>
              <Link href={`/dashboard/requests/${item.id}`} className="mt-2 inline-flex text-xs font-semibold text-primary">Open details</Link>
              {open ? (
                <div className="mt-4 grid gap-4">
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {config.fields.map((field) => (
                      <div key={field.key}>
                        <dt className="text-xs font-semibold text-muted">{field.label}</dt>
                        <dd className="text-sm">{fieldValue(item.details, field.key)}</dd>
                      </div>
                    ))}
                  </dl>
                  {finished ? (
                    <div className="rounded-2xl bg-card px-4 py-3 text-sm">
                      <p className="font-semibold">Completion summary</p>
                      <p className="mt-1">{item.completionSummary || history?.completionSummary || "Completed by the support team."}</p>
                      <p className="mt-2 text-xs text-muted">Completed {when(item.closedAt || history?.dateCompleted || "")}{item.assignee || history?.assignee ? ` · ${item.assignee || history?.assignee}` : ""}</p>
                    </div>
                  ) : null}
                  <div>
                    <p className="text-xs font-semibold text-muted">Documents</p>
                    <p className="text-sm">{history?.documents.length ? history.documents.join(", ") : fieldValue(item.details, "documents")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted">Payments</p>
                    <p className="text-sm">{history?.payments.length ? history.payments.join(", ") : "Not provided yet"}</p>
                  </div>
                  <ol className="grid gap-2">
                    <li className="text-sm"><span className="font-semibold">Submitted</span> <span className="text-muted">{when(item.createdAt)}</span></li>
                    {messages.map((message) => (
                      <li key={message.id || message.createdAt} className="rounded-2xl bg-card px-4 py-3 text-sm">
                        <p className="text-xs font-semibold">{message.name}</p>
                        <p className="mt-1">{message.body}</p>
                        <p className="mt-1 text-[11px] text-muted">{when(message.createdAt)}</p>
                      </li>
                    ))}
                    {finished ? <li className="text-sm"><span className="font-semibold">Completed</span> <span className="text-muted">{when(item.closedAt || history?.dateCompleted || "")}</span></li> : null}
                  </ol>
                  {finished ? <p className="text-sm text-muted">This chat is closed. The record stays in your {config.historyLabel.toLowerCase()}.</p> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
