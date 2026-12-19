"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { OfferBuilder } from "@/components/accommodation/offer-builder";
import { formatPounds, simpleStageIndex, simpleStages, stageLabels, type StayOption, type StayStage, type StayWorkflow } from "@/lib/accommodation/workflow";

type DeskStay = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  postcodeDistrict: string;
  moveInDate: string;
  stayLength: string;
  occupants: string;
  budget: string;
  accommodationType: string;
  furnished: string;
  notes: string;
  stage: StayStage;
  stageLabel: string;
  workflow: StayWorkflow;
};

export function SimpleAccommodationDesk() {
  const [stays, setStays] = useState<DeskStay[]>([]);
  const [tab, setTab] = useState<"new" | "past">("new");
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [builder, setBuilder] = useState<StayOption | "new" | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [review, setReview] = useState<{ action: string; payload: Record<string, unknown>; title: string } | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function load() {
    const response = await fetch("/api/accommodation/support");
    const body = (await response.json()) as { stays?: DeskStay[]; message?: string };
    if (!response.ok) throw new Error(body.message || "Requests could not be loaded.");
    setStays(body.stays ?? []);
  }

  useEffect(() => {
    void load().catch((reason: Error) => setError(reason.message));
    const timer = window.setInterval(() => void load().catch((reason: Error) => setError(reason.message)), 8000);
    return () => window.clearInterval(timer);
  }, []);

  const openStays = stays.filter((stay) => stay.stage !== "completed" && stay.workflow.requestDecision !== "declined");
  const pastStays = stays.filter((stay) => stay.stage === "completed" || stay.workflow.requestDecision === "declined");
  const listed = tab === "past" ? pastStays : openStays;
  const selected = listed.find((stay) => stay.id === selectedId) ?? listed[0] ?? null;
  const past = tab === "past";

  async function act(id: string, action: string, payload: Record<string, unknown> = {}) {
    setError("");
    const response = await fetch("/api/accommodation/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, payload }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      setError(body?.message || "That update could not be saved.");
      return;
    }
    setNotice(body?.message || "Saved.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  function ask(action: string, payload: Record<string, unknown>, title: string) {
    setReviewed(false);
    setReasonText("");
    setReview({ action, payload, title });
  }

  async function saveOffer(option: StayOption) {
    if (!selected) throw new Error("Choose a request.");
    const response = await fetch("/api/accommodation/support", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: selected.id, action: "save_option", payload: { option } }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) throw new Error(body?.message || "The offer could not be saved.");
    setNotice(option.published ? `${option.name} is published.` : "Draft saved.");
    await load();
  }

  async function confirmReview() {
    if (!selected || !review || !reviewed) return;
    const needsReason = review.action === "decline_request" || review.action === "reject";
    if (needsReason && reasonText.trim().length < 3) return;
    const current = review;
    setReview(null);
    await act(selected.id, current.action, { ...current.payload, reviewed: true, ...(needsReason ? { reason: reasonText.trim() } : {}) });
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-2xl font-semibold">Accommodation Requests</h1>
        <p className="mt-1 text-sm text-muted">New requests appear here. A completed request moves to Past Request on its own.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setTab("new"); setSelectedId(""); }} className={`h-11 rounded-full px-4 text-sm font-semibold ${tab === "new" ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>New Requests{openStays.length ? ` · ${openStays.length}` : ""}</button>
        <button type="button" onClick={() => { setTab("past"); setSelectedId(""); }} className={`h-11 rounded-full px-4 text-sm font-semibold ${tab === "past" ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>Past Request{pastStays.length ? ` · ${pastStays.length}` : ""}</button>
      </div>
      {tab === "new" && openStays.length > 0 ? <p className="text-sm font-semibold">{openStays.length} new request{openStays.length === 1 ? "" : "s"} waiting.</p> : null}
      {notice ? <p className="text-sm font-medium">{notice}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-[16rem_1fr]">
        <ul className="grid gap-2">
          {listed.map((stay) => (
            <li key={stay.id} className={`rounded-xl border p-3 ${selected?.id === stay.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
              <button type="button" onClick={() => setSelectedId(stay.id)} className="w-full text-left">
                <span className="block text-sm font-semibold">{stay.fullName}</span>
                <span className="block text-xs text-muted">{past ? stay.email : `${stay.city} · ${stageLabels[stay.stage]}`}</span>
              </button>
              {!past && stay.workflow.requestDecision !== "approved" ? (
                <span className="mt-2 flex gap-2">
                  <button type="button" className="h-8 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => { setSelectedId(stay.id); ask("approve_request", {}, "Confirm this request and start looking"); }}>Confirm</button>
                  <button type="button" className="h-8 rounded-full border border-[#c2414a] px-3 text-xs font-semibold text-[#c2414a]" onClick={() => { setSelectedId(stay.id); ask("decline_request", {}, "Decline this request"); }}>Decline</button>
                </span>
              ) : null}
            </li>
          ))}
          {listed.length === 0 ? <li className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">{past ? "No past accommodation requests yet." : "No new accommodation requests."}</li> : null}
        </ul>
        {selected ? (
          <section className="grid gap-4 rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{selected.fullName}</h2>
                <p className="text-sm text-muted">{selected.email} · {selected.phone || "No phone"}</p>
                <p className="mt-2 text-sm">Stage: {stageLabels[selected.stage]}</p>
              </div>
              {!past && selected.workflow.requestDecision !== "approved" ? (
                <div className="flex gap-2">
                  <button type="button" className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => ask("approve_request", {}, "Confirm this request and start looking")}>Confirm</button>
                  <button type="button" className="h-10 rounded-full border border-[#c2414a] px-4 text-sm font-semibold text-[#c2414a]" onClick={() => ask("decline_request", {}, "Decline this request")}>Decline</button>
                </div>
              ) : null}
            </div>
            <StageLine stage={selected.stage} events={selected.workflow.events} />
            <dl className="grid gap-1 text-sm">
              <Row label="Location" value={[selected.city, selected.area, selected.postcodeDistrict].filter(Boolean).join(", ")} />
              <Row label="Home" value={selected.accommodationType} />
              <Row label="Budget" value={selected.budget} />
              <Row label="Move-in" value={selected.moveInDate} />
              <Row label="Stay" value={selected.stayLength} />
              <Row label="Guests" value={selected.occupants} />
              <Row label="Furnished" value={selected.furnished} />
              <Row label="Additional requirements" value={selected.notes} />
            </dl>
            {selected.workflow.requestDecision === "declined" ? <p className="rounded-xl bg-[#fdeef0] px-3 py-2 text-sm text-[#c2414a]">Declined: {selected.workflow.supportDeclineReason}</p> : null}
            {past ? null : <div className="flex flex-wrap gap-2">
              {simpleStages.filter((item) => item.id !== "completed").map((item) => {
                const blocked = item.id === "options" && selected.workflow.options.every((option) => !option.published);
                return (
                  <button key={item.id} type="button" disabled={blocked} className="h-9 rounded-full border border-border px-3 text-xs font-semibold disabled:opacity-40" onClick={() => blocked ? setError("You must create and publish at least one accommodation offer before making it available to the user.") : ask("move", { stage: item.id }, `Move to ${item.label}`)}>{item.label}</button>
                );
              })}
              {selected.stage === "under_review" && selected.workflow.selectedOptionId ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => ask("approve", {}, "Approve this place and open payment")}>Approve place</button> : null}
              {selected.stage === "under_review" ? <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => ask("reject", {}, "Decline this place if it has been taken")}>Decline place</button> : null}
              {selected.workflow.payment.status !== "paid" && selected.stage === "payment_required" ? <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => ask("mark_paid", { method: "Demo payment", transactionId: "demo" }, "Record a demo payment")}>Record demo payment</button> : null}
              {selected.workflow.payment.status === "paid" && selected.stage !== "completed" ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => ask("confirm_paid", {}, "Confirm payment and complete the request")}>Confirm payment</button> : null}
              <button type="button" className="h-9 rounded-full bg-[#fdeef0] px-3 text-xs font-semibold text-[#c2414a]" onClick={() => setConfirmDelete(true)}>Delete request</button>
            </div>}
            {past ? <button type="button" className="h-9 w-fit rounded-full bg-[#fdeef0] px-3 text-xs font-semibold text-[#c2414a]" onClick={() => setConfirmDelete(true)}>Delete request</button> : null}
            <div className="grid gap-2 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Accommodation offers</h3>
                {past ? null : <button type="button" className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setBuilder("new")}>Create Accommodation Offer</button>}
              </div>
              <p className="text-xs text-muted">Publish at least one offer before moving this request to Accommodation Options Available. You can add more than one so the member can compare them.</p>
              {selected.workflow.options.length === 0 ? <p className="text-sm text-muted">No offers yet.</p> : (
                <ul className="grid gap-2">
                  {selected.workflow.options.map((option) => (
                    <li key={option.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2 text-sm">
                      <span>{option.name || "Untitled"} · {formatPounds(option.pricePence)} · {option.published ? "Published" : "Draft"}{option.id === selected.workflow.selectedOptionId ? " · selected" : ""}</span>
                      {past ? null : <button type="button" className="font-semibold text-primary" onClick={() => setBuilder(option)}>Edit</button>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {selected.workflow.payment.status === "paid" && !past ? <p className="text-sm">Paid {formatPounds(selected.workflow.payment.amountPence)}. Confirm payment to complete the request and email the receipt.</p> : null}
            {past && selected.workflow.payment.status === "paid" ? <p className="text-sm">Paid {formatPounds(selected.workflow.payment.amountPence)}.</p> : null}
          </section>
        ) : null}
      </div>
      {review && selected ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5">
            <h2 className="text-lg font-semibold">Review before you continue</h2>
            <p className="mt-2 text-sm">{review.title}</p>
            <p className="mt-3 text-sm text-muted">{selected.fullName} · {selected.city} · {selected.accommodationType} · {selected.budget}</p>
            <p className="mt-1 text-sm text-muted">{selected.notes || "No additional requirements."}</p>
            {review.action === "decline_request" || review.action === "reject" ? (
              <label className="mt-4 grid gap-1 text-sm">Reason
                <textarea value={reasonText} onChange={(event) => setReasonText(event.target.value)} className="min-h-20 rounded-xl border border-border bg-background px-3 py-2" placeholder={review.action === "reject" ? "For example, this accommodation has been taken by someone else" : "Tell the member why"} />
              </label>
            ) : null}
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.target.checked)} className="mt-1" />
              I have reviewed this request.
            </label>
            <div className="mt-4 flex gap-2">
              <button type="button" disabled={!reviewed || ((review.action === "decline_request" || review.action === "reject") && reasonText.trim().length < 3)} className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40" onClick={() => void confirmReview()}>Continue</button>
              <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setReview(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      {builder && selected ? <OfferBuilder initial={builder === "new" ? null : builder} city={selected.city} onClose={() => setBuilder(null)} onSave={saveOffer} /> : null}
      {confirmDelete && selected ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface p-5">
            <h2 className="text-lg font-semibold">Delete this request?</h2>
            <p className="mt-2 text-sm text-muted">This removes it for the support team and from {selected.fullName}&apos;s requests.</p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="h-10 rounded-full bg-[#c2414a] px-4 text-sm font-semibold text-white" onClick={() => { const id = selected.id; setConfirmDelete(false); setSelectedId(""); void act(id, "delete"); }}>Delete request</button>
              <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setConfirmDelete(false)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StageLine({ stage, events }: { stage: StayStage; events: StayWorkflow["events"] }) {
  const current = simpleStageIndex(stage);
  return (
    <ol>
      {simpleStages.map((item, index) => {
        const done = index < current;
        const active = index === current;
        const event = [...events].reverse().find((entry) => (entry.stage === "pending_confirmation" ? "options" : entry.stage === "confirmed" ? "payment_required" : entry.stage) === item.id);
        const last = index === simpleStages.length - 1;
        return (
          <li key={item.id} className="grid grid-cols-[28px_1fr] gap-3">
            <div className="flex flex-col items-center">
              <span className={`grid h-7 w-7 place-items-center rounded-full ${done || active ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                {done ? <Check className="h-3.5 w-3.5" /> : <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-white" : "bg-muted"}`} />}
              </span>
              {last ? null : <span className={`my-1 w-px flex-1 ${done ? "bg-primary" : "bg-border"}`} style={{ minHeight: 24 }} />}
            </div>
            <div className={last ? "" : "pb-4"}>
              <p className={`text-sm font-semibold ${done || active ? "" : "text-muted"}`}>{item.label}</p>
              <p className="text-xs text-muted">{event ? `${when(event.at)} · ${event.actor}` : active ? "Current" : "Not reached yet."}</p>
              {event ? <p className="text-sm">{event.body}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-muted">{label}</dt><dd>{value || "Not provided yet"}</dd></div>;
}
