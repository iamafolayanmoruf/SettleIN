"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { categoryCatalog, fieldValue, requestCategories, type RequestCategory } from "@/lib/requests/catalog";
import { parseJobMatches } from "@/lib/requests/job-matches";
import { requestIsOpen, type ServiceRequest } from "@/lib/requests/shared";

function when(value: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(date);
}

function statusLabel(status: string, detailsReady = false) {
  if (/cancel/i.test(status)) return "Cancelled";
  if (/completed|closed/i.test(status)) return "Completed";
  if (/confirm|picked/i.test(status)) return "Confirmed";
  if (/payment/i.test(status)) return "Payment required";
  if (detailsReady || /matches_found/i.test(status)) return "Details ready";
  if (/review/i.test(status)) return "Under review";
  if (/progress|search|option|pending|replied/i.test(status)) return "In progress";
  return "Submitted";
}

function progressFor(status: string, detailsReady = false) {
  const label = statusLabel(status, detailsReady);
  if (label === "Completed" || label === "Cancelled") return 100;
  if (label === "Confirmed" || label === "Details ready") return 88;
  if (label === "Payment required") return 72;
  if (label === "Under review") return 58;
  if (label === "In progress") return 40;
  return 16;
}

function tone(status: string, detailsReady = false) {
  const label = statusLabel(status, detailsReady);
  if (label === "Completed" || label === "Confirmed" || label === "Details ready") return "bg-[#e8f8f1] text-[#14815c]";
  if (label === "Cancelled") return "bg-[#fdeef0] text-[#c2414a]";
  if (label === "Payment required" || label === "Under review") return "bg-[#fff3e5] text-[#b86a12]";
  if (label === "In progress") return "bg-[#eaf2ff] text-[#2463eb]";
  return "bg-[#f4f7fb] text-[#5d7086]";
}

function jobDetailsReady(request: ServiceRequest) {
  return request.kind === "job" && parseJobMatches(request.details.matches).length > 0;
}

function jobStatus(request: ServiceRequest) {
  return jobDetailsReady(request) ? "Details sent" : "Job request sent";
}

export function RequestHistory() {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState<RequestCategory>("accommodation");
  const [openId, setOpenId] = useState("");

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("category");
    if (next && requestCategories.includes(next as RequestCategory)) setCategory(next as RequestCategory);
  }, []);

  useEffect(() => {
    void fetch("/api/requests")
      .then(async (response) => {
        const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
        if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
        setRequests(body.requests ?? []);
      })
      .catch((reason: Error) => setError(reason.message));
  }, []);

  return <RequestBoard requests={requests} error={error} category={category} openId={openId} onCategory={setCategory} onOpen={setOpenId} />;
}

export function RequestBoard({ requests, error, category, openId, onCategory, onOpen }: {
  requests: ServiceRequest[] | null;
  error: string;
  category: RequestCategory;
  openId: string;
  onCategory: (category: RequestCategory) => void;
  onOpen: (id: string) => void;
}) {
  const visible = useMemo(() => (requests ?? []).filter((item) => item.kind === category), [requests, category]);
  const selected = visible.find((item) => item.id === openId) ?? visible[0] ?? null;
  const config = categoryCatalog[category];
  const counts = Object.fromEntries(requestCategories.map((item) => [item, (requests ?? []).filter((request) => request.kind === item).length])) as Record<RequestCategory, number>;

  return (
    <div className="grid gap-6">
      <header>
        <p className="text-[10px] font-bold tracking-[0.14em] text-[#899ab0]">YOUR REQUESTS</p>
        <h1 className="mt-2 text-[26px] font-bold tracking-[-0.03em] text-[#102443]">Each request has its own place.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6d7f96]">Accommodation, airport pickup, Job Support, driver lessons, and personal assistance stay separate. Open Job Support to see the agencies and companies sent for you.</p>
      </header>
      {error ? <p className="rounded-2xl bg-[#fdeef0] px-4 py-3 text-sm text-[#c2414a]">{error}</p> : null}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {requestCategories.map((item) => {
          const lane = categoryCatalog[item];
          const active = item === category;
          return (
            <li key={item}>
              <button type="button" onClick={() => { onCategory(item); window.history.replaceState(null, "", `/dashboard/bookings?category=${item}`); }} className={`flex h-full w-full flex-col rounded-[16px] border p-4 text-left transition ${active ? "border-[#2463eb] bg-white shadow-[0_10px_30px_rgba(36,99,235,0.08)]" : "border-[#e6ecf3] bg-white hover:border-[#c9d7ea]"}`}>
                <span className={`grid h-10 w-10 place-items-center rounded-[12px] ${lane.tint}`}><img src={lane.icon} alt="" width={20} height={20} /></span>
                <span className="mt-4 text-[13px] font-semibold text-[#102443]">{lane.label}</span>
                <span className="mt-1 text-[22px] font-bold tracking-[-0.04em] text-[#102443]">{requests ? counts[item] : "–"}</span>
                <span className="text-[11px] text-[#6d7f96]">{counts[item] === 1 ? "request" : "requests"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!requests ? <p className="text-sm text-[#6d7f96]">Loading your requests…</p> : null}
      {requests && visible.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#d5e0ec] bg-white px-6 py-12 text-center">
          <span className={`mx-auto grid h-14 w-14 place-items-center rounded-2xl ${config.tint}`}><img src={config.icon} alt="" width={24} height={24} /></span>
          <p className="mt-4 text-lg font-bold text-[#102443]">No {config.label.toLowerCase()} requests yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6d7f96]">When you send one, it appears here and with the support team. It will not be mixed with your other requests.</p>
          <Link href={config.startHref} className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#2463eb] px-4 text-sm font-semibold text-white">Start a request</Link>
        </div>
      ) : null}
      {visible.length > 0 && selected ? (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <ul className="grid content-start gap-3">
            {visible.map((item) => {
              const active = item.id === selected.id;
              const headline = config.fields.map((field) => item.details[field.key]).find((value) => value?.trim()) || item.summary || "Details on the way";
              const ready = jobDetailsReady(item);
              const label = item.kind === "job" ? jobStatus(item) : statusLabel(item.status, ready);
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => onOpen(item.id)} className={`w-full rounded-[16px] border bg-white p-4 text-left ${active ? "border-[#2463eb]" : "border-[#e6ecf3]"}`}>
                    <span className="flex items-start justify-between gap-3">
                      <span>
                        <span className="block text-sm font-semibold text-[#102443]">{headline}</span>
                        <span className="mt-1 block text-[11px] text-[#6d7f96]">{item.id} · {when(item.createdAt)}</span>
                      </span>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.kind === "job" ? (ready ? "bg-[#e8f8f1] text-[#14815c]" : "bg-[#eaf2ff] text-[#2463eb]") : tone(item.status, ready)}`}>{label}</span>
                    </span>
                    {item.kind === "job" ? <span className="mt-3 block text-[11px] text-[#6d7f96]">{ready ? "Places to apply are ready." : "Our team will get back within 7 days, and it may be sooner."}</span> : (
                    <span className="mt-3 flex items-center gap-2">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#ebf0f6]"><span className="block h-full rounded-full bg-[#2463eb]" style={{ width: `${progressFor(item.status, ready)}%` }} /></span>
                      <span className="text-[11px] text-[#6d7f96]">{progressFor(item.status, ready)}%</span>
                    </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <RequestCase request={selected} />
        </div>
      ) : null}
    </div>
  );
}

function RequestCase({ request }: { request: ServiceRequest }) {
  const config = categoryCatalog[request.kind as RequestCategory];
  const history = request.history;
  const messages = history?.conversation.length ? history.conversation : request.messages;
  const finished = !requestIsOpen(request.status);
  const matches = request.kind === "job" ? parseJobMatches(request.details.matches) : [];
  const ready = matches.length > 0;
  return (
    <article className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] text-[#899ab0]">{config?.label.toUpperCase()}</p>
          <h2 className="mt-1 text-xl font-bold tracking-[-0.03em] text-[#102443]">{request.kind === "job" ? jobStatus(request) : statusLabel(request.status, ready)}</h2>
          <p className="mt-1 text-xs text-[#6d7f96]">{request.kind === "job" ? (ready ? "These are the places you can apply." : "Our team will get back to you within 7 days, and it may be sooner.") : `Opened ${when(request.createdAt)}${finished ? ` · Completed ${when(request.closedAt || history?.dateCompleted || "")}` : ""}`}</p>
        </div>
        <Link href={`/dashboard/requests/${request.id}`} className="text-xs font-semibold text-[#2463eb]">Open details →</Link>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        {(config?.fields ?? []).map((field) => (
          <div key={field.key} className="rounded-xl bg-[#f7f9fc] px-3 py-2">
            <dt className="text-[10px] font-bold tracking-wide text-[#899ab0]">{field.label.toUpperCase()}</dt>
            <dd className="mt-1 text-sm text-[#102443]">{fieldValue(request.details, field.key)}</dd>
          </div>
        ))}
      </dl>
      {request.kind === "job" ? (
        <div className="mt-5">
          <p className="text-[10px] font-bold tracking-[0.14em] text-[#899ab0]">WHERE YOU CAN APPLY</p>
          {matches.length === 0 ? <p className="mt-3 rounded-xl bg-[#f7f9fc] px-3 py-3 text-sm text-[#6d7f96]">The Support Team will send the places where you can apply. They will appear here.</p> : (
            <ul className="mt-3 grid gap-3">
              {matches.map((item) => (
                <li key={item.id} className="rounded-2xl border border-[#e6ecf3] bg-[#f7f9fc] px-4 py-4 text-sm text-[#102443]">
                  <p className="text-base font-bold">{item.name}</p>
                  <p className="mt-1 text-[#6d7f96]">{item.kind === "company" ? "Company" : "Agency"}</p>
                  {item.place ? <p className="mt-2">Area: {item.place}</p> : null}
                  {item.phone ? <p className="mt-1">Phone: {item.phone}</p> : null}
                  {item.website ? <p className="mt-1 break-all">Website: {item.website}</p> : null}
                  {item.note ? <p className="mt-1">{item.note}</p> : null}
                  {item.website ? <a className="mt-3 inline-flex h-10 items-center rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white" href={/^https?:\/\//i.test(item.website) ? item.website : `https://${item.website}`} target="_blank" rel="noreferrer">Apply here</a> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
      {finished && request.kind !== "job" ? (
        <div className="mt-4 rounded-2xl bg-[#e8f8f1] px-4 py-3">
          <p className="text-xs font-bold text-[#14815c]">Completion summary</p>
          <p className="mt-1 text-sm text-[#102443]">{request.completionSummary || history?.completionSummary || "Completed by the support team."}</p>
          {request.assignee || history?.assignee ? <p className="mt-2 text-xs text-[#5d7086]">Support team · {request.assignee || history?.assignee}</p> : null}
        </div>
      ) : null}
      {request.kind === "job" ? null : <div className="mt-5">
        <p className="text-[10px] font-bold tracking-[0.14em] text-[#899ab0]">CONVERSATION</p>
        <ol className="mt-3 grid gap-2">
          <li className="text-sm text-[#102443]"><span className="font-semibold">Submitted</span> <span className="text-[#6d7f96]">{when(request.createdAt)}</span></li>
          {messages.length === 0 ? <li className="rounded-xl bg-[#f7f9fc] px-3 py-3 text-sm text-[#6d7f96]">{request.summary || "The support team has not written yet."}</li> : null}
          {messages.map((message) => (
            <li key={message.id || message.createdAt} className={`max-w-[92%] rounded-2xl px-3 py-2 text-sm ${message.role === "admin" ? "bg-[#eaf2ff]" : "ml-auto bg-[#f7f9fc]"}`}>
              <p className="text-[11px] font-semibold text-[#5d7086]">{message.role === "admin" ? message.name || "Support team" : "You"}</p>
              <p className="mt-1 text-[#102443]">{message.body}</p>
            </li>
          ))}
          {finished ? <li className="text-sm"><span className="font-semibold text-[#14815c]">Chat closed</span> <span className="text-[#6d7f96]">The record stays in your history.</span></li> : null}
        </ol>
      </div>}
    </article>
  );
}
