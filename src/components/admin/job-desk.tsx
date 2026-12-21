"use client";

import { useEffect, useState } from "react";
import { categoryCatalog, fieldValue } from "@/lib/requests/catalog";
import { parseJobMatches, type JobMatch } from "@/lib/requests/job-matches";
import { requestIsOpen, type ServiceRequest } from "@/lib/requests/shared";

const emptyMatch: Omit<JobMatch, "id"> = { kind: "agency", name: "", place: "", phone: "", website: "", note: "" };

export function JobDesk() {
  const category = categoryCatalog.job;
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [matches, setMatches] = useState<JobMatch[]>([]);
  const [draft, setDraft] = useState<Omit<JobMatch, "id">>(emptyMatch);
  const [pending, setPending] = useState(false);

  async function load() {
    const response = await fetch("/api/admin/requests?kind=job");
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Job requests could not be loaded.");
      return;
    }
    setRequests((body.requests ?? []).filter((item) => item.kind === "job" && requestIsOpen(item.status)));
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = requests.filter((item) => `${item.fullName} ${item.email} ${item.summary}`.toLowerCase().includes(query.trim().toLowerCase()));
  const current = requests.find((item) => item.id === selectedId) ?? null;

  function open(item: ServiceRequest) {
    setSelectedId(item.id);
    setMatches(parseJobMatches(item.details.matches));
    setDraft({ ...emptyMatch, place: item.details.city || "" });
    setMessage("");
  }

  function addMatch() {
    if (draft.name.trim().length < 2) {
      setMessage("Write the agency or company name.");
      return;
    }
    setMatches((items) => [...items, { ...draft, id: `match-${Date.now()}`, name: draft.name.trim(), place: draft.place.trim(), phone: draft.phone.trim(), website: draft.website.trim(), note: draft.note.trim() }]);
    setDraft({ ...emptyMatch, kind: draft.kind, place: current?.details.city || "" });
    setMessage("");
  }

  async function send() {
    if (!current) return;
    if (matches.length === 0) {
      setMessage("Add at least one agency or company close to this member.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, action: "job_matches", matches }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Details sent." : "Those details could not be sent."));
    if (response.ok) await load();
  }

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[10px] font-bold tracking-[0.14em] text-muted">SUPPORT TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Job Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Click a name to see the job request. Add the places where they can apply, then send the details. They get a notification and can open My Requests, then Job Support.</p>
      </header>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a name or Gmail" className="h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
      {message && !current ? <p className="text-sm font-medium">{message}</p> : null}
      <ul className="grid gap-2">
        {visible.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => open(item)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left">
              <span>
                <span className="block text-sm font-semibold">{item.fullName || "Member"}</span>
                <span className="block text-xs text-muted">{item.email || "No email"}</span>
              </span>
              <span className="text-xs font-semibold text-primary">{parseJobMatches(item.details.matches).length ? "Details sent" : "Job request sent"}</span>
            </button>
          </li>
        ))}
        {visible.length === 0 ? <li className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">No job requests waiting.</li> : null}
      </ul>
      {current ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/45 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`${current.fullName || "Member"} job request`}>
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close job request" onClick={() => setSelectedId("")} />
          <div className="relative z-10 max-h-[92vh] w-[min(96vw,52rem)] overflow-y-auto rounded-[1.5rem] bg-surface p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{current.fullName || "Member"}</h2>
                <p className="text-sm text-muted">{current.email || "No email"}</p>
              </div>
              <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setSelectedId("")}>Close</button>
            </div>
            {message ? <p className="mb-3 text-sm font-medium">{message}</p> : null}
            <dl className="grid gap-3 sm:grid-cols-2">
              {category.fields.map((field) => (
                <div key={field.key} className="rounded-xl bg-card px-3 py-2">
                  <dt className="text-[10px] font-bold tracking-wide text-muted">{field.label.toUpperCase()}</dt>
                  <dd className="mt-1 text-sm">{fieldValue(current.details, field.key)}</dd>
                </div>
              ))}
            </dl>
            <section className="mt-5 grid gap-3">
              <h3 className="text-sm font-semibold">Where they can apply</h3>
              {matches.length === 0 ? <p className="text-sm text-muted">Add the agencies or companies close to them, with every detail they need to apply.</p> : (
                <ul className="grid gap-2">
                  {matches.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
                      <span>
                        <span className="block font-semibold">{item.name}</span>
                        <span className="block text-muted">{item.kind === "company" ? "Company" : "Agency"}{item.place ? ` · ${item.place}` : ""}</span>
                        {item.phone ? <span className="block">{item.phone}</span> : null}
                        {item.website ? <span className="block">{item.website}</span> : null}
                        {item.note ? <span className="block">{item.note}</span> : null}
                      </span>
                      <button type="button" className="text-xs font-semibold text-[#c2414a]" onClick={() => setMatches((rows) => rows.filter((row) => row.id !== item.id))}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="grid gap-2 rounded-xl border border-border p-3">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={`h-9 rounded-full px-3 text-xs font-semibold ${draft.kind === "agency" ? "bg-primary text-primary-foreground" : "border border-border"}`} onClick={() => setDraft((value) => ({ ...value, kind: "agency" }))}>Agency</button>
                  <button type="button" className={`h-9 rounded-full px-3 text-xs font-semibold ${draft.kind === "company" ? "bg-primary text-primary-foreground" : "border border-border"}`} onClick={() => setDraft((value) => ({ ...value, kind: "company" }))}>Company</button>
                </div>
                <input value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} placeholder="Agency or company name" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={draft.place} onChange={(event) => setDraft((value) => ({ ...value, place: event.target.value }))} placeholder="Area or city near them" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={draft.phone} onChange={(event) => setDraft((value) => ({ ...value, phone: event.target.value }))} placeholder="Phone" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={draft.website} onChange={(event) => setDraft((value) => ({ ...value, website: event.target.value }))} placeholder="Website where they can apply" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={draft.note} onChange={(event) => setDraft((value) => ({ ...value, note: event.target.value }))} placeholder="What they should know before they apply" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                <button type="button" className="h-10 w-fit rounded-full border border-border px-4 text-sm font-semibold" onClick={addMatch}>Add to the list</button>
              </div>
              <button type="button" disabled={pending} className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" onClick={() => void send()}>{pending ? "Sending…" : "Send details"}</button>
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
}
