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
    setNotice("Saved.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  function publish(stay: DeskStay) {
    const option: Partial<StayOption> = {
      published: true,
      name,
      address,
      location: stay.city,
      description,
      pricePence: Math.round(Number(price || 0) * 100),
      bedrooms,
    };
    void act(stay.id, "save_option", { option });
    setName("");
    setAddress("");
    setPrice("");
    setBedrooms("");
    setDescription("");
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
            <li key={stay.id}>
              <button type="button" onClick={() => setSelectedId(stay.id)} className={`w-full rounded-xl border p-3 text-left ${selected?.id === stay.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                <span className="block text-sm font-semibold">{stay.fullName}</span>
                <span className="block text-xs text-muted">{stay.city} · {stageLabels[stay.stage]}</span>
              </button>
            </li>
          ))}
          {stays.length === 0 ? <li className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">No accommodation requests yet.</li> : null}
        </ul>
        {selected ? (
          <section className="grid gap-4 rounded-2xl border border-border bg-surface p-5">
            <div>
              <h2 className="text-lg font-semibold">{selected.fullName}</h2>
              <p className="text-sm text-muted">{selected.email} · {selected.phone || "No phone"}</p>
              <p className="mt-2 text-sm">Stage: {stageLabels[selected.stage]}</p>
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
            <div className="flex flex-wrap gap-2">
              {simpleStages.filter((item) => item.id !== "completed").map((item) => (
                <button key={item.id} type="button" className="h-9 rounded-full border border-border px-3 text-xs font-semibold" onClick={() => void act(selected.id, "move", { stage: item.id })}>{item.label}</button>
              ))}
              {selected.workflow.selectedOptionId ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => void act(selected.id, "approve")}>Approve</button> : null}
              {selected.workflow.payment.status === "paid" ? <button type="button" className="h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground" onClick={() => void act(selected.id, "confirm_paid")}>Confirm payment</button> : null}
            </div>
            <div className="grid gap-2 rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold">Add a place for the member to view</h3>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Name" className="h-10 rounded-xl border border-border px-3 text-sm" />
              <input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Address" className="h-10 rounded-xl border border-border px-3 text-sm" />
              <input value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price in pounds" className="h-10 rounded-xl border border-border px-3 text-sm" />
              <input value={bedrooms} onChange={(event) => setBedrooms(event.target.value)} placeholder="Bedrooms" className="h-10 rounded-xl border border-border px-3 text-sm" />
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Details about the place" className="min-h-20 rounded-xl border border-border px-3 py-2 text-sm" />
              <button type="button" className="h-10 w-fit rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => publish(selected)}>Send to member</button>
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
