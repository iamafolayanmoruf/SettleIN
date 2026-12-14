"use client";

import { Check, ChevronLeft, ChevronRight, Loader2, MapPin, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatPounds, stageLabels, stageMessage, stayStages, type StayOption, type StayStage } from "@/lib/accommodation/workflow";

type PublicOption = StayOption & { totalPence: number };

type MemberStayData = {
  id: string;
  createdAt: string;
  city: string;
  area: string;
  postcodeDistrict: string;
  moveInDate: string;
  checkoutDate: string;
  occupants: string;
  budget: string;
  accommodationType: string;
  notes: string;
  furnished: string;
  stage: StayStage;
  stageLabel: string;
  message: string;
  events: { id: string; stage: StayStage; at: string; actor: string; body: string }[];
  options: PublicOption[];
  selected: PublicOption | null;
  payment: { status: string; amountPence: number; transactionId: string; paidAt: string; method: string };
  confirmationNumber: string;
  propertyContact: string;
  emergency: string;
  review: string;
  documents: { name: string; url: string }[];
};

const reasons = ["Price too high", "Location not suitable", "Property does not meet expectations", "Need different options", "Other"];

export function MemberStay({ id }: { id: string }) {
  const paid = useSearchParams().get("paid") === "1";
  const [stay, setStay] = useState<MemberStayData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState("");
  const [property, setProperty] = useState<PublicOption | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [reason, setReason] = useState(reasons[0]);
  const [review, setReview] = useState("");

  const load = useCallback(async () => {
    const response = await fetch(`/api/accommodation/workflow?id=${encodeURIComponent(id)}`);
    const body = (await response.json()) as { stay?: MemberStayData; message?: string };
    if (!response.ok || !body.stay) throw new Error(body.message || "That request could not be found.");
    setStay(body.stay);
  }, [id]);

  useEffect(() => {
    void load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  useEffect(() => {
    if (!paid) return;
    void fetch("/api/accommodation/workflow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "confirm_payment" }) })
      .then(() => load())
      .catch(() => undefined);
  }, [paid, id, load]);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setPending(action);
    setError("");
    const response = await fetch("/api/accommodation/workflow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, ...extra }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    if (!response.ok) {
      setError(body?.message || "That update could not be saved.");
      return;
    }
    setProperty(null);
    setNotice(action === "accept" ? "Your selection is with the accommodation team." : action === "decline" ? "The accommodation team will look for new options." : "Saved.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  async function pay() {
    setPending("pay");
    const response = await fetch("/api/accommodation/workflow/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const body = (await response.json().catch(() => null)) as { url?: string; mode?: string; message?: string } | null;
    if (!response.ok) {
      setPending("");
      setError(body?.message || "Payment could not start.");
      return;
    }
    if (body?.url) {
      window.location.href = body.url;
      return;
    }
    setPending("");
    setNotice("Your booking is confirmed.");
    await load().catch(() => undefined);
  }

  if (error && !stay) return <p className="rounded-[20px] bg-white p-6 text-sm text-[#b42318]">{error}</p>;
  if (!stay) return <div className="h-64 animate-pulse rounded-[20px] bg-white" />;

  const choosing = stay.stage === "options" || stay.stage === "pending_confirmation";
  const place = [stay.city, stay.area, stay.postcodeDistrict].filter(Boolean).join(", ");

  return (
    <div className="grid gap-6 pb-8">
      <header className="relative overflow-hidden rounded-[20px] bg-[#2157cd] px-6 py-6 text-white">
        <div className="absolute top-[-80px] right-[-40px] h-56 w-56 rounded-full bg-[#2b68e6]" aria-hidden="true" />
        <div className="relative">
          <Link href="/dashboard/bookings" className="text-[11px] font-semibold text-[#d6e4ff]">My requests</Link>
          <p className="mt-3 text-[10px] font-bold tracking-[0.14em] text-[#c9dbff]">ACCOMMODATION</p>
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em]">{stay.stageLabel}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#e3ecff]">{stay.message}</p>
          <p className="mt-4 text-[11px] text-[#d6e4ff]">Request {stay.id} · Opened {when(stay.createdAt)}</p>
        </div>
      </header>
      {notice ? <p className="rounded-2xl bg-[#e5f7ef] px-4 py-3 text-sm text-[#0f7a4d]">{notice}</p> : null}
      {error ? <p className="text-sm text-[#b42318]">{error}</p> : null}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <StayProgress stage={stay.stage} events={stay.events} />
        <Summary stay={stay} place={place} />
      </div>
      {stay.stage === "searching" ? <Searching /> : null}
      {choosing ? (
        <section>
          <h2 className="text-lg font-bold">Available accommodation options</h2>
          {stay.options.length === 0 ? <p className="mt-3 text-sm text-[#6d7f96]">No properties have been published yet.</p> : (
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {stay.options.map((option) => <PropertyCard key={option.id} option={option} onOpen={() => { setAgreed(false); setProperty(option); }} />)}
            </ul>
          )}
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void act("decline", { reason }); }}>
            <label className="grid gap-1 text-xs font-semibold text-[#53657c]">Decline these options
              <select value={reason} onChange={(event) => setReason(event.target.value)} className="h-10 rounded-xl border border-[#e6ecf3] bg-white px-3 text-sm font-medium text-[#102443]">{reasons.map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <button type="submit" disabled={pending === "decline"} className="h-10 rounded-xl border border-[#e6ecf3] bg-white px-4 text-xs font-semibold">Decline accommodation</button>
          </form>
        </section>
      ) : null}
      {stay.selected && !choosing ? <Selected option={stay.selected} /> : null}
      {stay.stage === "payment_required" && stay.selected ? (
        <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
          <h2 className="text-lg font-bold">Payment</h2>
          <PriceLines option={stay.selected} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => void pay()} disabled={pending === "pay"} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white">{pending === "pay" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}Pay now</button>
            <button type="button" onClick={() => window.print()} className="h-10 rounded-xl border border-[#e6ecf3] px-4 text-xs font-semibold">Download summary</button>
          </div>
        </section>
      ) : null}
      {stay.stage === "confirmed" || stay.stage === "completed" ? (
        <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
          <h2 className="text-lg font-bold">{stay.stage === "completed" ? "Booking completed" : "Confirmed"}</h2>
          <p className="mt-2 text-sm">Booking number <span className="font-semibold">{stay.confirmationNumber || "Pending"}</span></p>
          <p className="mt-1 text-sm text-[#6d7f96]">Payment {stay.payment.status}{stay.payment.transactionId ? ` · ${stay.payment.transactionId}` : ""}</p>
          {stay.propertyContact ? <p className="mt-2 text-sm">Property contact: {stay.propertyContact}</p> : null}
          {stay.emergency ? <p className="text-sm">Emergency: {stay.emergency}</p> : null}
          {place ? <a className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#2463eb]" href={mapHref(place)}><MapPin className="h-3.5 w-3.5" />Directions</a> : null}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => window.print()} className="h-10 rounded-xl bg-[#102443] px-4 text-xs font-semibold text-white">{stay.stage === "completed" ? "Download invoice" : "Download confirmation"}</button>
            <button type="button" onClick={() => window.print()} className="h-10 rounded-xl border border-[#e6ecf3] px-4 text-xs font-semibold">View receipt</button>
          </div>
          {stay.documents.length > 0 ? <ul className="mt-4 grid gap-2">{stay.documents.map((file) => <li key={file.url}><a className="text-sm font-semibold text-[#2463eb]" href={file.url}>{file.name}</a></li>)}</ul> : null}
        </section>
      ) : null}
      {stay.stage === "completed" ? (
        <form className="rounded-[20px] border border-[#e6ecf3] bg-white p-5" onSubmit={(event) => { event.preventDefault(); void act("review", { review }); }}>
          <h2 className="text-lg font-bold">Leave a review</h2>
          {stay.review ? <p className="mt-2 text-sm">{stay.review}</p> : (
            <>
              <textarea value={review} onChange={(event) => setReview(event.target.value)} className="mt-3 min-h-24 w-full rounded-2xl border border-[#e6ecf3] px-4 py-3 text-sm" placeholder="How was the stay?" />
              <button type="submit" className="mt-3 h-10 rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white">Send review</button>
            </>
          )}
          <Link href="/accommodation" className="mt-4 inline-flex text-xs font-semibold text-[#2463eb]">Request new accommodation</Link>
        </form>
      ) : null}
      <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
        <h2 className="text-lg font-bold">Need assistance?</h2>
        <p className="mt-2 text-sm text-[#6d7f96]">Our support team is available if you need help with your accommodation request.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/dashboard/assistant" className="h-10 rounded-xl bg-[#e7f0ff] px-4 text-xs font-semibold leading-10 text-[#2463eb]">Chat support</Link>
          <Link href="/dashboard/support" className="h-10 rounded-xl border border-[#e6ecf3] px-4 text-xs font-semibold leading-10">Contact support</Link>
          <Link href="/dashboard/support" className="h-10 rounded-xl border border-[#e6ecf3] px-4 text-xs font-semibold leading-10">Submit ticket</Link>
        </div>
      </section>
      {property ? (
        <PropertyDialog
          option={property}
          agreed={agreed}
          setAgreed={setAgreed}
          pending={pending === "accept"}
          onClose={() => setProperty(null)}
          onAccept={() => void act("accept", { optionId: property.id, agreed })}
        />
      ) : null}
    </div>
  );
}

export function StayProgress({ stage, events }: { stage: StayStage; events: MemberStayData["events"] }) {
  const current = Math.max(0, stayStages.indexOf(stage));
  return (
    <section className="rounded-[20px] border border-[#e6ecf3] bg-white px-5 py-6">
      <h2 className="text-lg font-bold text-[#102443]">Progress</h2>
      <ol className="mt-6">
        {stayStages.map((item, index) => {
          const done = index < current;
          const active = index === current;
          const event = [...events].reverse().find((entry) => entry.stage === item);
          const last = index === stayStages.length - 1;
          return (
            <li key={item} className="grid grid-cols-[28px_1fr] gap-4">
              <div className="flex flex-col items-center">
                <span className={`grid h-7 w-7 place-items-center rounded-full ${done || active ? "bg-[#2463eb] text-white" : "bg-[#e8eef5] text-[#9aafc4]"}`}>
                  {done ? <Check className="h-3.5 w-3.5" /> : active ? <span className="h-2.5 w-2.5 rounded-full bg-white" /> : <span className="h-2.5 w-2.5 rounded-full bg-[#c5d2e0]" />}
                </span>
                {last ? null : <span className={`my-1 w-px flex-1 ${done ? "bg-[#2463eb]" : "bg-[#e6ecf3]"}`} style={{ minHeight: 28 }} />}
              </div>
              <div className={last ? "" : "pb-6"}>
                <p className={`text-sm font-bold ${active || done ? "text-[#102443]" : "text-[#8aa0b8]"}`}>{stageLabels[item]}</p>
                <p className="mt-1 text-xs text-[#6d7f96]">{event ? `${when(event.at)} · ${event.actor}` : active ? "In progress" : done ? "Passed" : "Not reached yet."}</p>
                {active || done ? <p className="mt-1 text-sm leading-6 text-[#334e68]">{event?.body || stageMessage(item)}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Summary({ stay, place }: { stay: MemberStayData; place: string }) {
  const rows = [
    ["Destination", place],
    ["Check-in", present(stay.moveInDate)],
    ["Check-out", present(stay.checkoutDate)],
    ["Guests", stay.occupants],
    ["Preferred budget", stay.budget],
    ["Accommodation type", stay.accommodationType],
    ["Special requirements", stay.notes],
  ];
  return (
    <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
      <h2 className="text-lg font-bold">Your request</h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-[#f8fafd] px-4 py-3">
            <dt className="text-[11px] font-semibold text-[#8aa0b8]">{label}</dt>
            <dd className="mt-1 text-sm font-medium">{value || "Not provided yet"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Searching() {
  return (
    <section className="rounded-[20px] border border-[#e6ecf3] bg-white px-5 py-8 text-center">
      <div className="mx-auto flex w-fit gap-2" aria-hidden="true">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#2463eb]" />
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#2463eb] [animation-delay:150ms]" />
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#2463eb] [animation-delay:300ms]" />
      </div>
      <p className="mt-4 text-sm font-semibold">Searching for accommodation</p>
    </section>
  );
}

function PropertyCard({ option, onOpen }: { option: PublicOption; onOpen: () => void }) {
  return (
    <li className="overflow-hidden rounded-[20px] border border-[#e6ecf3] bg-white shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
      <div className="relative h-56 bg-[#e7f0ff]">{option.images[0] ? <img src={option.images[0]} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-sm text-[#6d7f96]">Photos arrive with the option</span>}<span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#102443]">{formatPounds(option.totalPence)}</span></div>
      <div className="p-4">
        <p className="text-[17px] font-bold text-[#102443]">{option.name}</p>
        <p className="mt-1 flex items-center gap-1 text-sm text-[#6d7f96]"><MapPin className="h-3.5 w-3.5" />{option.location || "Location not set"}{option.distance ? ` · ${option.distance}` : ""}</p>
        <p className="mt-3 text-xs text-[#6d7f96]">{option.bedrooms || "—"} bed · {option.bathrooms || "—"} bath · {option.furnished || "Furnishing not set"}{option.wifi ? " · Wi-Fi" : ""}{option.parking ? " · Parking" : ""}</p>
        <button type="button" onClick={onOpen} className="mt-4 h-10 w-full rounded-xl bg-[#102443] text-xs font-semibold text-white">View details</button>
      </div>
    </li>
  );
}

function Selected({ option }: { option: PublicOption }) {
  return (
    <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
      <h2 className="text-lg font-bold">Selected property</h2>
      <p className="mt-2 font-semibold">{option.name}</p>
      <p className="text-sm text-[#6d7f96]">{option.address || option.location}</p>
      <p className="mt-2 text-sm font-semibold">{formatPounds(option.totalPence)}</p>
    </section>
  );
}

function PropertyDialog({ option, agreed, setAgreed, pending, onClose, onAccept }: { option: PublicOption; agreed: boolean; setAgreed: (value: boolean) => void; pending: boolean; onClose: () => void; onAccept: () => void }) {
  const [image, setImage] = useState(0);
  const [full, setFull] = useState(false);
  const photo = option.images[image] || "";
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-[#10233a]/50 p-4">
      <div className="mx-auto max-w-3xl rounded-[24px] bg-white p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-2xl font-bold">{option.name}</h2>
          <button type="button" aria-label="Close property" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-[#e6ecf3]"><X className="h-4 w-4" /></button>
        </div>
        <div className="relative mt-4 h-64 overflow-hidden rounded-2xl bg-[#e7f0ff]">
          {photo ? <button type="button" onClick={() => setFull(true)} className="h-full w-full"><img src={photo} alt="" className="h-full w-full object-cover" /></button> : <p className="grid h-full place-items-center text-sm text-[#6d7f96]">No photos yet</p>}
          {option.images.length > 1 ? (
            <div className="absolute inset-x-3 bottom-3 flex justify-between">
              <button type="button" aria-label="Previous photo" onClick={() => setImage((value) => (value - 1 + option.images.length) % option.images.length)} className="grid h-9 w-9 place-items-center rounded-full bg-white"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" aria-label="Next photo" onClick={() => setImage((value) => (value + 1) % option.images.length)} className="grid h-9 w-9 place-items-center rounded-full bg-white"><ChevronRight className="h-4 w-4" /></button>
            </div>
          ) : null}
        </div>
        {option.videoUrl ? <a href={option.videoUrl} className="mt-3 inline-flex text-sm font-semibold text-[#2463eb]">Play property video</a> : null}
        <p className="mt-4 text-sm leading-6">{option.description || "No description yet."}</p>
        <p className="mt-3 text-sm text-[#6d7f96]">{option.address} · {option.bedrooms} bed · {option.bathrooms} bath · Wi-Fi {option.wifi ? "yes" : "no"} · Parking {option.parking ? "yes" : "no"}</p>
        {option.amenities ? <p className="mt-2 text-sm">Amenities: {option.amenities}</p> : null}
        {option.nearby ? <p className="mt-2 text-sm">Nearby: {option.nearby}</p> : null}
        {option.availability ? <p className="mt-2 text-sm">Availability: {option.availability}</p> : null}
        {(option.address || option.location) ? <a className="mt-2 inline-flex text-sm font-semibold text-[#2463eb]" href={mapHref(option.address || option.location)}>Open map</a> : null}
        <PriceLines option={option} />
        <div className="mt-4 grid gap-2 rounded-2xl bg-[#f8fafd] p-4 text-sm leading-6">
          <p className="font-semibold">Terms and conditions</p>
          <p>{option.terms || "The accommodation team has not added extra terms."}</p>
          <p>Cancellation: {option.cancellation || "Not provided yet."}</p>
          <p>Refunds: {option.refund || "Not provided yet."}</p>
          <p>Damage: {option.damage || "Not provided yet."}</p>
          <p>Payment: {option.paymentTerms || "Not provided yet."}</p>
          <p>Check-in and check-out: {option.checkInRules || "Not provided yet."}</p>
          <p>House rules: {option.rules || "Not provided yet."}</p>
        </div>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-1" />
          I have read and agree to the accommodation terms and conditions.
        </label>
        <button type="button" disabled={!agreed || pending} onClick={onAccept} className="mt-4 h-11 rounded-xl bg-[#2463eb] px-5 text-sm font-semibold text-white disabled:opacity-40">Accept accommodation</button>
      </div>
      {full && photo ? (
        <button type="button" className="fixed inset-0 z-50 bg-black" onClick={() => setFull(false)}>
          <img src={photo} alt="" className="h-full w-full object-contain" />
        </button>
      ) : null}
    </div>
  );
}

function PriceLines({ option }: { option: PublicOption }) {
  const rows = [
    ["Accommodation", option.pricePence],
    ["Service fee", option.serviceFeePence],
    ["Taxes", option.taxPence],
  ];
  return (
    <dl className="mt-4 grid gap-1 text-sm">
      {rows.map(([label, value]) => <div key={String(label)} className="flex justify-between"><dt>{label}</dt><dd>{formatPounds(Number(value))}</dd></div>)}
      <div className="flex justify-between border-t border-[#e6ecf3] pt-2 font-semibold"><dt>Total</dt><dd>{formatPounds(option.totalPence)}</dd></div>
      <div className="flex justify-between text-[#6d7f96]"><dt>Deposit</dt><dd>{formatPounds(option.depositPence)}</dd></div>
    </dl>
  );
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }).format(date);
}

function present(value: string) {
  if (!value) return "";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(date);
}

function mapHref(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
