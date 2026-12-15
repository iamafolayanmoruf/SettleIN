"use client";

import { useEffect, useMemo, useState } from "react";
import { formatPounds, stageLabels, stayStages, type StayOption, type StayStage, type StayWorkflow } from "@/lib/accommodation/workflow";

type DeskStay = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  moveInDate: string;
  stayLength: string;
  occupants: string;
  budget: string;
  accommodationType: string;
  notes: string;
  createdAt: string;
  stage: StayStage;
  stageLabel: string;
  workflow: StayWorkflow;
};

const blank = (): StayOption => ({
  id: "",
  published: false,
  name: "",
  description: "",
  address: "",
  location: "",
  distance: "",
  pricePence: 0,
  serviceFeePence: 0,
  taxPence: 0,
  depositPence: 0,
  bedrooms: "",
  bathrooms: "",
  amenities: "",
  wifi: false,
  parking: false,
  furnished: "",
  nearby: "",
  availability: "",
  rules: "",
  terms: "",
  cancellation: "",
  refund: "",
  damage: "",
  paymentTerms: "",
  checkInRules: "",
  images: [],
  videoUrl: "",
  bills: "",
});

export function AccommodationSupportDesk() {
  const [stays, setStays] = useState<DeskStay[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<StayStage | "">("");
  const [selectedId, setSelectedId] = useState("");

  async function load() {
    const response = await fetch("/api/accommodation/support");
    const body = (await response.json()) as { stays?: DeskStay[]; message?: string };
    if (!response.ok) throw new Error(body.message || "Requests could not be loaded.");
    setStays(body.stays ?? []);
  }

  useEffect(() => {
    void load().catch((reason: Error) => setError(reason.message));
  }, []);

  const filtered = useMemo(() => stays.filter((stay) => {
    const haystack = `${stay.id} ${stay.fullName} ${stay.city} ${stay.email}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!stage || stay.stage === stage);
  }), [stays, query, stage]);
  const selected = stays.find((stay) => stay.id === selectedId) ?? filtered[0] ?? null;
  const counts = Object.fromEntries(stayStages.map((item) => [item, stays.filter((stay) => stay.stage === item).length])) as Record<StayStage, number>;

  async function act(id: string, action: string, payload: Record<string, unknown> = {}) {
    setError("");
    const response = await fetch("/api/accommodation/support", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, payload }) });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      setError(body?.message || "The update could not be saved.");
      return;
    }
    setNotice("Saved.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  return (
    <div className="grid gap-6">
      <header>
        <p className="text-xs font-semibold tracking-wide text-muted">ACCOMMODATION TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Accommodation requests</h1>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stayStages.map((item) => (
          <li key={item}><button type="button" onClick={() => setStage(stage === item ? "" : item)} className={`w-full rounded-2xl border p-4 text-left ${stage === item ? "border-primary bg-lavender" : "border-border bg-surface"}`}><span className="block text-2xl font-semibold">{counts[item]}</span><span className="mt-1 block text-xs text-muted">{stageLabels[item]}</span></button></li>
        ))}
      </ul>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, city, or request ID" className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-sm" />
        <button type="button" onClick={() => { setStage(""); setQuery(""); }} className="h-11 rounded-xl border border-border px-4 text-sm font-semibold">Clear filters</button>
      </div>
      {notice ? <p className="text-sm font-medium text-primary">{notice}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="grid items-start gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <ul className="grid gap-2">
          {filtered.map((stay) => (
            <li key={stay.id}>
              <button type="button" onClick={() => setSelectedId(stay.id)} className={`w-full rounded-2xl border p-4 text-left ${selected?.id === stay.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                <p className="text-sm font-semibold">{stay.fullName}</p>
                <p className="mt-1 text-xs text-muted">{stay.id} · {stay.city} · {stay.budget}</p>
                <p className="mt-2 text-xs font-semibold text-primary">{stay.stageLabel}</p>
              </button>
            </li>
          ))}
          {filtered.length === 0 ? <li className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">No requests match.</li> : null}
        </ul>
        {selected ? <StayEditor key={selected.id + selected.workflow.events.length} stay={selected} onAct={act} /> : null}
      </div>
    </div>
  );
}

function StayEditor({ stay, onAct }: { stay: DeskStay; onAct: (id: string, action: string, payload?: Record<string, unknown>) => Promise<void> }) {
  const [option, setOption] = useState<StayOption>(blank());
  const [assignee, setAssignee] = useState(stay.workflow.assignee);
  const [checkoutDate, setCheckoutDate] = useState(stay.workflow.checkoutDate);
  const [propertyContact, setPropertyContact] = useState(stay.workflow.propertyContact);
  const [emergency, setEmergency] = useState(stay.workflow.emergency);
  const [notes, setNotes] = useState(stay.workflow.internalNotes);
  const [message, setMessage] = useState("");
  const chosen = stay.workflow.options.find((item) => item.id === stay.workflow.selectedOptionId);

  function set<K extends keyof StayOption>(key: K, value: StayOption[K]) {
    setOption((current) => ({ ...current, [key]: value }));
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const urls = [...option.images];
    for (const file of Array.from(files).slice(0, 4)) {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/accommodation/support", { method: "POST", body: form });
      const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
      if (body?.url) urls.push(body.url);
      else if (body?.message) window.alert(body.message);
    }
    set("images", urls.slice(0, 8));
  }

  return (
    <div className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
      <div>
        <h2 className="text-xl font-semibold">{stay.fullName}</h2>
        <p className="mt-1 text-sm text-muted">{stay.email} · {stay.phone || "No phone"} · {stay.stageLabel}</p>
        <p className="mt-2 text-sm">{stay.city}{stay.area ? `, ${stay.area}` : ""} · {stay.accommodationType} · {stay.occupants} guests · {stay.budget}</p>
        <p className="text-sm text-muted">Check-in {stay.moveInDate || "not set"} · {stay.stayLength}</p>
        {stay.notes ? <p className="mt-2 rounded-2xl bg-card px-3 py-2 text-sm">{stay.notes}</p> : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => void onAct(stay.id, "search")}>Start search</button>
        <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void onAct(stay.id, "approve")}>Approve selection</button>
        <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void onAct(stay.id, "reject")}>Reject selection</button>
        <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void onAct(stay.id, "mark_paid")}>Record payment</button>
        <button type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void onAct(stay.id, "complete", { propertyContact, emergency })}>Complete booking</button>
      </div>
      {chosen ? <p className="text-sm">Selected: <span className="font-semibold">{chosen.name}</span> · {formatPounds(chosen.pricePence + chosen.serviceFeePence + chosen.taxPence)} · Payment {stay.workflow.payment.status}{stay.workflow.confirmationNumber ? ` · ${stay.workflow.confirmationNumber}` : ""}</p> : <p className="text-sm text-muted">No property selected yet.</p>}
      <label className="grid gap-1 text-xs font-semibold">Assign to
        <span className="flex gap-2"><input value={assignee} onChange={(event) => setAssignee(event.target.value)} className="h-10 flex-1 rounded-xl border border-border px-3 text-sm font-medium" /><button type="button" className="rounded-xl border border-border px-3 text-xs" onClick={() => void onAct(stay.id, "assign", { assignee })}>Save</button></span>
      </label>
      <div className="grid gap-3 rounded-2xl border border-border p-4">
        <h3 className="font-semibold">Add accommodation option</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Property name" value={option.name} onChange={(value) => set("name", value)} />
          <Field label="Location" value={option.location} onChange={(value) => set("location", value)} />
          <Field label="Address" value={option.address} onChange={(value) => set("address", value)} />
          <Field label="Distance" value={option.distance} onChange={(value) => set("distance", value)} />
          <Field label="Price (£)" value={option.pricePence ? String(option.pricePence / 100) : ""} onChange={(value) => set("pricePence", Math.round(Number(value || 0) * 100))} />
          <Field label="Service fee (£)" value={option.serviceFeePence ? String(option.serviceFeePence / 100) : ""} onChange={(value) => set("serviceFeePence", Math.round(Number(value || 0) * 100))} />
          <Field label="Tax (£)" value={option.taxPence ? String(option.taxPence / 100) : ""} onChange={(value) => set("taxPence", Math.round(Number(value || 0) * 100))} />
          <Field label="Deposit (£)" value={option.depositPence ? String(option.depositPence / 100) : ""} onChange={(value) => set("depositPence", Math.round(Number(value || 0) * 100))} />
          <Field label="Bedrooms" value={option.bedrooms} onChange={(value) => set("bedrooms", value)} />
          <Field label="Bathrooms" value={option.bathrooms} onChange={(value) => set("bathrooms", value)} />
        </div>
        <Area label="Description" value={option.description} onChange={(value) => set("description", value)} />
        <Area label="Amenities" value={option.amenities} onChange={(value) => set("amenities", value)} />
        <Area label="Nearby places" value={option.nearby} onChange={(value) => set("nearby", value)} />
        <Area label="House rules" value={option.rules} onChange={(value) => set("rules", value)} />
        <Area label="Terms and conditions" value={option.terms} onChange={(value) => set("terms", value)} />
        <Area label="Cancellation policy" value={option.cancellation} onChange={(value) => set("cancellation", value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={option.wifi} onChange={(event) => set("wifi", event.target.checked)} />Wi-Fi</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={option.parking} onChange={(event) => set("parking", event.target.checked)} />Parking</label>
        <Field label="Furnished" value={option.furnished} onChange={(value) => set("furnished", value)} />
        <Field label="Availability" value={option.availability} onChange={(value) => set("availability", value)} />
        <Field label="Video link" value={option.videoUrl} onChange={(value) => set("videoUrl", value)} />
        <Field label="Image links, one per line" value={option.images.join("\n")} onChange={(value) => set("images", value.split("\n").map((item) => item.trim()).filter(Boolean))} />
        <label className="grid gap-1 text-xs font-semibold">Upload images or video
          <input type="file" accept="image/*,video/*" multiple onChange={(event) => void addFiles(event.target.files)} className="text-sm" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="h-10 rounded-xl border border-border px-4 text-xs font-semibold" onClick={() => void onAct(stay.id, "save_option", { option: { ...option, published: false } })}>Save draft</button>
          <button type="button" className="h-10 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground" onClick={() => void onAct(stay.id, "save_option", { option: { ...option, published: true } })}>Publish option</button>
        </div>
      </div>
      <ul className="grid gap-2">
        {stay.workflow.options.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-card px-3 py-2 text-sm">
            <span>{item.name} · {item.published ? "Published" : "Draft"}</span>
            <span className="flex gap-2">
              <button type="button" className="font-semibold text-primary" onClick={() => setOption(item)}>Edit</button>
              <button type="button" className="font-semibold" onClick={() => void onAct(stay.id, "remove_option", { optionId: item.id })}>Remove</button>
            </span>
          </li>
        ))}
      </ul>
      <label className="grid gap-1 text-xs font-semibold">Message the member
        <span className="flex gap-2"><input value={message} onChange={(event) => setMessage(event.target.value)} className="h-10 flex-1 rounded-xl border border-border px-3 text-sm font-medium" /><button type="button" className="rounded-xl border border-border px-3 text-xs" onClick={() => { void onAct(stay.id, "more_info", { note: message }); setMessage(""); }}>Send</button></span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Check-out" value={checkoutDate} onChange={setCheckoutDate} />
        <Field label="Property contact" value={propertyContact} onChange={setPropertyContact} />
        <Field label="Emergency details" value={emergency} onChange={setEmergency} />
      </div>
      <Area label="Internal notes" value={notes} onChange={setNotes} />
      <button type="button" className="h-10 w-fit rounded-xl border border-border px-4 text-xs font-semibold" onClick={() => void onAct(stay.id, "details", { checkoutDate, propertyContact, emergency, internalNotes: notes })}>Save booking details</button>
      <ol className="grid gap-2 text-sm">
        {stay.workflow.events.map((event) => <li key={event.id}><span className="font-semibold">{event.body}</span> <span className="text-muted">{event.actor}</span></li>)}
      </ol>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="grid gap-1 text-xs font-semibold">{label}<input value={value} onChange={(event) => onChange(event.target.value)} className="h-10 rounded-xl border border-border px-3 text-sm font-medium" /></label>;
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="grid gap-1 text-xs font-semibold">{label}<textarea value={value} onChange={(event) => onChange(event.target.value)} className="min-h-20 rounded-xl border border-border px-3 py-2 text-sm font-medium" /></label>;
}
