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

function labelFor(status: string, kind: RequestCategory) {
  if (status === "driver_assigned") return "Driver accepted";
  if (status === "pending_driver" || status === "assignment_pending") return "Waiting for Driver";
  if (status === "en_route") return "Ride started";
  if (status === "picked_up") return "Driver completed";
  if (kind === "removals" && (status === "completed" || status === "closed")) return "Completed";
  if (kind === "removals" && status === "cancelled") return "Cancelled";
  if (status === "completed" || status === "closed") return "Both confirmed";
  if (status === "in_progress") return "In progress";
  if (status === "replied") return "Replied";
  if (kind === "removals" && status === "awaiting_payment") return "Confirmed — pay now";
  if (kind === "removals" && status === "paid") return "Paid";
  if (kind === "removals") return "Request Pending";
  return "Submitted";
}

function fundsLabel(status: string) {
  if (status === "available") return "Active";
  if (status === "paid") return "Paid";
  if (status === "pending") return "Pending";
  return "Not delivered";
}

export function CategoryDesk({ kind, initial = [], hint = "" }: { kind: RequestCategory; initial?: ServiceRequest[]; hint?: string }) {
  const category = categoryCatalog[kind];
  const [requests, setRequests] = useState<ServiceRequest[]>(initial.filter((item) => item.kind === kind && (kind === "pickup" ? item.status !== "cancelled" : requestIsOpen(item.status))));
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [drivers, setDrivers] = useState<{ id: string; name: string; phone: string }[]>([]);
  const [price, setPrice] = useState("");
  const [driverId, setDriverId] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [tab, setTab] = useState<"details" | "chat" | "activity">("details");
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
    setRequests((body.requests ?? []).filter((item) => item.kind === kind && (kind === "pickup" ? item.status !== "cancelled" : requestIsOpen(item.status))));
  }, [kind]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (kind !== "removals") return;
    void fetch("/api/admin/removals")
      .then((response) => (response.ok ? response.json() : { drivers: [] }))
      .then((body: { drivers?: { id: string; name: string; phone: string }[] }) => setDrivers(body.drivers ?? []));
  }, [kind]);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.id} ${item.fullName} ${item.email} ${item.summary} ${Object.values(item.details).join(" ")}`.toLowerCase();
    const matchesStatus = !status || (status === "in_progress" ? item.status === "in_progress" || item.status === "replied" : item.status === status);
    return haystack.includes(query.trim().toLowerCase()) && matchesStatus;
  }), [requests, query, status]);
  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;
  const counts = {
    submitted: requests.filter((item) => item.status === "submitted").length,
    in_progress: requests.filter((item) => item.status === "in_progress" || item.status === "replied").length,
    all: requests.length,
  };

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
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold tracking-[0.14em] text-muted">SUPPORT TEAM</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">{category.deskTitle}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{kind === "pickup" ? "Each airport pickup shows the date, the member, and the driver. The driver starts and completes the ride, then the member confirms. You can still move a ride if you need to, and you are notified when the driver completes it." : `Only ${category.label.toLowerCase()} requests arrive in this desk.`}</p>
        </div>
        <div className="flex items-center gap-3">
          {kind === "pickup" ? <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void payFriday(setMessage, load)}>Send Friday payouts</button> : null}
          <span className={`grid h-12 w-12 place-items-center rounded-2xl ${category.tint}`}><img src={category.icon} alt="" width={22} height={22} /></span>
        </div>
      </header>
      <ul className="grid gap-3 sm:grid-cols-3">
        {[
          { key: "", label: "Open", value: counts.all },
          { key: "submitted", label: "New", value: counts.submitted },
          { key: "in_progress", label: "With the team", value: counts.in_progress },
        ].map((item) => (
          <li key={item.label}>
            <button type="button" onClick={() => setStatus(status === item.key ? "" : item.key)} className={`w-full rounded-2xl border p-4 text-left ${status === item.key ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
              <span className="block text-2xl font-semibold tracking-[-0.04em]">{item.value}</span>
              <span className="mt-1 block text-xs text-muted">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a name, email, city, or request ID" className="h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
      {message ? <p className="text-sm font-medium">{message}</p> : null}
      {visible.length === 0 ? (
        <div className="rounded-[1.5rem] border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="text-lg font-semibold">Nothing waiting in {category.label.toLowerCase()}</p>
          <p className="mt-2 text-sm text-muted">New requests of this type will land here on their own.</p>
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <ul className="grid content-start gap-2">
            {visible.map((item) => {
              const headline = category.fields.map((field) => item.details[field.key]).find((value) => value?.trim()) || item.summary || "New request";
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => { setSelected(item.id); setAssignee(item.assignee); setConfirming(false); setTab("details"); }} className={`w-full rounded-2xl border p-4 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{item.fullName || "Member"}</span>
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold text-primary">{labelFor(item.status, kind)}</span>
                    </span>
                    <span className="mt-1 block break-words text-xs leading-5 text-muted">{headline}</span>
                    {kind === "pickup" ? <span className="mt-1 block break-words text-xs font-semibold leading-5">Driver: {item.details.driverName || "Waiting for a driver"}</span> : null}
                    <span className="mt-2 block text-[11px] text-muted">{when(item.createdAt)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {current ? (
            <section className="rounded-[1.5rem] border border-border bg-surface">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <h2 className="text-xl font-semibold">{current.fullName || "Member"}</h2>
                  <p className="text-sm text-muted">{current.email || "No email"} · {current.id}</p>
                </div>
                {kind === "pickup" ? null : <button type="button" className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setConfirming(true)}>Complete request</button>}
              </div>
              <div className="flex gap-2 px-5 pt-4">
                {(["details", "chat", "activity"] as const).map((item) => (
                  <button key={item} type="button" onClick={() => setTab(item)} className={`h-9 rounded-full px-4 text-xs font-semibold capitalize ${tab === item ? "bg-primary text-primary-foreground" : "bg-card"}`}>{item}</button>
                ))}
              </div>
              <div className="p-5">
                {tab === "details" ? (
                  <div className="grid gap-4">
                    {kind === "pickup" ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl bg-card px-3 py-2">
                          <p className="text-[10px] font-bold tracking-wide text-muted">MEMBER</p>
                          <p className="mt-1 text-sm font-semibold">{current.fullName || "Member"}</p>
                          <p className="text-xs text-muted">{current.email || "No email"}</p>
                        </div>
                        <div className="rounded-xl bg-card px-3 py-2">
                          <p className="text-[10px] font-bold tracking-wide text-muted">DRIVER PARTNER</p>
                          <p className="mt-1 text-sm font-semibold">{current.details.driverName || "Waiting for a driver"}</p>
                          <p className="text-xs text-muted">{[current.details.driverPlate, fundsLabel(current.details.earningStatus || "")].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                    ) : null}
                    {kind === "pickup" ? (
                      <div className="grid gap-2 rounded-xl bg-card px-3 py-3">
                        <p className="text-sm font-semibold">Ride checks</p>
                        <p className="text-sm text-muted">Started: {current.details.rideStartedAt || "Not started"} · Driver completed: {current.details.driverCompletedAt || "Waiting"} · Member confirmed: {current.details.memberConfirmedAt || "Waiting"}</p>
                        <div className="flex flex-wrap gap-2">
                          {current.status === "driver_assigned" ? <button type="button" className="h-10 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void act("ride_start")}>Record ride started</button> : null}
                          {current.status === "driver_assigned" || current.status === "en_route" ? <button type="button" className="h-10 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void act("ride_driver_complete")}>Record driver completed</button> : null}
                          {current.status === "picked_up" ? <button type="button" className="h-10 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => void act("ride_member_confirm")}>Record member confirmation</button> : null}
                        </div>
                      </div>
                    ) : null}
                    {kind === "removals" && (current.status === "submitted" || current.status === "awaiting_payment") ? (
                      <div className="grid gap-3 rounded-xl bg-card px-3 py-3">
                        <p className="text-sm font-semibold">Confirm this removals request</p>
                        <p className="text-sm text-muted">Set the price and the driver. The member pays after you confirm. Driver contact is shown to the member only after payment, and the driver then sees the member details.</p>
                        <label className="grid gap-1 text-xs font-semibold">Price in pounds
                          <input value={price} onChange={(event) => setPrice(event.target.value)} className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium" placeholder="45.00" />
                        </label>
                        <label className="grid gap-1 text-xs font-semibold">Driver partner
                          <select value={driverId} onChange={(event) => {
                            const next = event.target.value;
                            const chosen = drivers.find((item) => item.id === next);
                            setDriverId(next);
                            if (chosen) {
                              setDriverName(chosen.name);
                              setDriverPhone(chosen.phone);
                            }
                          }} className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium">
                            <option value="">Choose a driver partner</option>
                            {drivers.map((item) => <option key={item.id} value={item.id}>{item.name}{item.phone ? ` · ${item.phone}` : ""}</option>)}
                          </select>
                        </label>
                        <label className="grid gap-1 text-xs font-semibold">Driver name
                          <input value={driverName} onChange={(event) => setDriverName(event.target.value)} className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium" />
                        </label>
                        <label className="grid gap-1 text-xs font-semibold">Driver phone
                          <input value={driverPhone} onChange={(event) => setDriverPhone(event.target.value)} className="h-10 rounded-xl border border-border bg-background px-3 text-sm font-medium" />
                        </label>
                        <button type="button" className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act("removals_confirm", { price, driverId, driverName, driverPhone })}>Confirm request</button>
                      </div>
                    ) : null}
                    {kind === "pickup" && current.details.earningStatus === "pending" ? (
                      <button type="button" className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act("confirm_funds")}>Confirm funds</button>
                    ) : null}
                    <dl className="grid gap-3 sm:grid-cols-2">
                      {category.fields.map((field) => (
                        <div key={field.key} className="rounded-xl bg-card px-3 py-2">
                          <dt className="text-[10px] font-bold tracking-wide text-muted">{field.label.toUpperCase()}</dt>
                          <dd className="mt-1 text-sm">{fieldValue(current.details, field.key)}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="grid gap-1 text-xs font-semibold">Assigned to
                        <input value={assignee} onChange={(event) => setAssignee(event.target.value)} className="h-10 w-56 rounded-xl border border-border bg-background px-3 text-sm font-medium" placeholder="Support team member" />
                      </label>
                      <button type="button" className="h-10 rounded-xl border border-border px-3 text-xs font-semibold" onClick={() => void act("assign", { assignee })}>Save</button>
                      {kind === "pickup" || kind === "removals" ? null : (
                        <label className="grid gap-1 text-xs font-semibold">Status
                          <select value={["submitted", "in_progress", "replied"].includes(current.status) ? current.status : "submitted"} onChange={(event) => void act("status", { status: event.target.value })} className="h-10 rounded-xl border border-border bg-background px-3 text-sm">
                            <option value="submitted">Submitted</option>
                            <option value="in_progress">In progress</option>
                            <option value="replied">Replied</option>
                          </select>
                        </label>
                      )}
                    </div>
                  </div>
                ) : null}
                {tab === "chat" ? <RequestChat request={current} onSend={async (text) => { await sendReply(current.id, text, setMessage, load); }} /> : null}
                {tab === "activity" ? (
                  <ol className="grid gap-3">
                    <li className="rounded-xl bg-card px-3 py-2 text-sm"><span className="font-semibold">Request submitted</span> <span className="text-muted">{when(current.createdAt)}</span></li>
                    {current.repliedAt ? <li className="rounded-xl bg-card px-3 py-2 text-sm"><span className="font-semibold">Support team replied</span> <span className="text-muted">{when(current.repliedAt)}</span></li> : null}
                    {current.messages.map((item) => <li key={item.id} className="rounded-xl bg-card px-3 py-2 text-sm"><span className="font-semibold">{item.name}</span> <span className="text-muted">{item.body}</span></li>)}
                    {current.messages.length === 0 ? <li className="text-sm text-muted">No messages yet. The opening request is in Details.</li> : null}
                  </ol>
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      )}
      {confirming && current ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/40 p-4">
          <div className="w-full max-w-md rounded-[1.5rem] bg-surface p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Are you sure you want to complete this request?</h2>
            <p className="mt-2 text-sm leading-6 text-muted">The chat closes, the status becomes Completed, and the record is saved in {current.fullName || "this member"}&apos;s {category.historyLabel.toLowerCase()}.</p>
            <label className="mt-4 grid gap-1 text-xs font-semibold">Completion summary
              <textarea value={summary} onChange={(event) => setSummary(event.target.value)} className="min-h-24 rounded-xl border border-border px-3 py-2 text-sm font-medium" placeholder="What was arranged?" />
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act("complete", { summary, assignee })}>Complete request</button>
              <button type="button" className="h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function payFriday(setMessage: (value: string) => void, load: () => Promise<void>) {
  const response = await fetch("/api/admin/requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "pay_friday" }),
  });
  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  setMessage(body?.message || (response.ok ? "Friday payouts sent." : "Friday payouts could not be sent."));
  if (response.ok) await load();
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
