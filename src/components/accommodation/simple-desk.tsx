"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";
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
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [price, setPrice] = useState("");
  const [bedrooms, setBedrooms] = useState("");
  const [description, setDescription] = useState("");
  const [bathrooms, setBathrooms] = useState("");
  const [bills, setBills] = useState("All bills included");
  const [parking, setParking] = useState(false);
  const [wifi, setWifi] = useState(true);
  const [furnished, setFurnished] = useState("Furnished");
  const [deposit, setDeposit] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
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
  }, []);

  const selected = stays.find((stay) => stay.id === selectedId) ?? stays[0] ?? null;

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

  function clearPlace() {
    setName("");
    setAddress("");
    setPrice("");
    setBedrooms("");
    setBathrooms("");
    setDescription("");
    setDeposit("");
    setImages([]);
    setParking(false);
    setWifi(true);
    setBills("All bills included");
    setFurnished("Furnished");
  }

  async function uploadPicture(file: File) {
    setUploading(true);
    setError("");
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/accommodation/support", { method: "POST", body: form });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    setUploading(false);
    if (!response.ok || !body?.url) {
      setError(body?.message || "The picture could not be uploaded.");
      return;
    }
    setImages((current) => [...current, body.url!].slice(0, 6));
  }

  async function confirmReview() {
    if (!selected || !review || !reviewed) return;
    const needsReason = review.action === "decline_request" || review.action === "reject";
    if (needsReason && reasonText.trim().length < 3) return;
    const current = review;
    setReview(null);
    await act(selected.id, current.action, { ...current.payload, reviewed: true, ...(needsReason ? { reason: reasonText.trim() } : {}) });
    if (current.action === "save_option") clearPlace();
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-2xl font-semibold">Accommodation Requests</h1>
        <p className="mt-1 text-sm text-muted">New requests appear here. Move each one to the next stage.</p>
      </header>
      {notice ? <p className="text-sm font-medium">{notice}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="grid items-start gap-4 lg:grid-cols-[16rem_1fr]">
        <ul className="grid gap-2">
          {stays.map((stay) => (
            <li key={stay.id} className={`rounded-xl border p-3 ${selected?.id === stay.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
              <button type="button" onClick={() => setSelectedId(stay.id)} className="w-full text-left">
                <span className="block text-sm font-semibold">{stay.fullName}</span>
                <span className="block text-xs text-muted">{stay.city} · {stageLabels[stay.stage]}</span>
              </button>
              {stay.workflow.requestDecision !== "approved" ? (
                <span className="mt-2 flex gap-2">
                  <button type="button" className="h-8 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => { setSelectedId(stay.id); ask("approve_request", {}, "Confirm this request and start looking"); }}>Confirm</button>
                  <button type="button" className="h-8 rounded-full border border-[#c2414a] px-3 text-xs font-semibold text-[#c2414a]" onClick={() => { setSelectedId(stay.id); ask("decline_request", {}, "Decline this request"); }}>Decline</button>
                </span>
              ) : null}
            </li>
          ))}
          {stays.length === 0 ? <li className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">No accommodation requests yet.</li> : null}
        </ul>
        {selected ? (
          <section className="grid gap-4 rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{selected.fullName}</h2>
                <p className="text-sm text-muted">{selected.email} · {selected.phone || "No phone"}</p>
                <p className="mt-2 text-sm">Stage: {stageLabels[selected.stage]}</p>
              </div>
              {selected.workflow.requestDecision !== "approved" ? (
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
            <div className="flex flex-wrap gap-2">
              {simpleStages.filter((item) => item.id !== "completed").map((item) => (
                <button key={item.id} type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => ask("move", { stage: item.id }, `Move to ${item.label}`)}>{item.label}</button>
              ))}
              {selected.stage === "under_review" && selected.workflow.selectedOptionId ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => ask("approve", {}, "Approve this place and open payment")}>Approve place</button> : null}
              {selected.stage === "under_review" ? <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => ask("reject", {}, "Decline this place if it has been taken")}>Decline place</button> : null}
              {selected.workflow.payment.status !== "paid" && selected.stage === "payment_required" ? <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => ask("mark_paid", { method: "Demo payment", transactionId: "demo" }, "Record a demo payment")}>Record demo payment</button> : null}
              {selected.workflow.payment.status === "paid" && selected.stage !== "completed" ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => ask("confirm_paid", {}, "Confirm payment and complete the request")}>Confirm payment</button> : null}
              <button type="button" className="h-9 rounded-full bg-[#fdeef0] px-3 text-xs font-semibold text-[#c2414a]" onClick={() => setConfirmDelete(true)}>Delete request</button>
            </div>
            <div className="grid gap-2 rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold">Send one place</h3>
              <p className="text-xs text-muted">Only one accommodation is open at a time. Sending another replaces the place the member can see.</p>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
              <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Address" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
              <div className="grid gap-2 sm:grid-cols-2">
                <input value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Rent in pounds" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={deposit} onChange={(event) => setDeposit(event.target.value)} placeholder="Deposit in pounds" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={bedrooms} onChange={(event) => setBedrooms(event.target.value)} placeholder="Bedrooms" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
                <input value={bathrooms} onChange={(event) => setBathrooms(event.target.value)} placeholder="Bathrooms" className="h-10 rounded-xl border border-border bg-background px-3 text-sm" />
              </div>
              <label className="text-sm">Bills
                <select value={bills} onChange={(event) => setBills(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
                  {["All bills included", "Some bills included", "Bills not included"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="text-sm">Furnished
                <select value={furnished} onChange={(event) => setFurnished(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-border bg-background px-3 text-sm">
                  {["Furnished", "Unfurnished", "Part furnished"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={parking} onChange={(event) => setParking(event.target.checked)} />Parking space</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={wifi} onChange={(event) => setWifi(event.target.checked)} />Wi-Fi</label>
              <label className="text-sm">Pictures
                <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadPicture(file); event.target.value = ""; }} />
              </label>
              {uploading ? <p className="text-xs text-muted">Uploading picture…</p> : null}
              {images.length > 0 ? (
                <div className="flex gap-2 overflow-x-auto">
                  {images.map((url) => <img key={url} src={url} alt="" className="h-24 w-32 shrink-0 rounded-xl object-cover" />)}
                </div>
              ) : null}
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Details about the place" className="min-h-20 rounded-xl border border-border bg-background px-3 py-2 text-sm" />
              <button type="button" className="h-10 w-fit rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => ask("save_option", { option: { published: true, name, address, location: selected.city, description, pricePence: Math.round(Number(price || 0) * 100), depositPence: Math.round(Number(deposit || 0) * 100), bedrooms, bathrooms, bills, parking, wifi, furnished, images } satisfies Partial<StayOption> }, "Send this one place to the member")}>Send this place</button>
            </div>
            {selected.workflow.options.length > 0 ? (
              <ul className="grid gap-1 text-sm">
                {selected.workflow.options.map((option) => <li key={option.id}>{option.name} · {formatPounds(option.pricePence)}{option.id === selected.workflow.selectedOptionId ? " · selected" : ""}</li>)}
              </ul>
            ) : null}
            {selected.workflow.payment.status === "paid" ? <p className="text-sm">Paid {formatPounds(selected.workflow.payment.amountPence)}. Confirm payment to complete the request and email the receipt.</p> : null}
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
