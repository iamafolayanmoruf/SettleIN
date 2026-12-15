"use client";

import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatPounds, simpleStageIndex, simpleStages, type StayOption, type StayStage } from "@/lib/accommodation/workflow";

type PublicOption = StayOption & { totalPence: number };

type MemberStayData = {
  id: string;
  createdAt: string;
  city: string;
  area: string;
  postcodeDistrict: string;
  moveInDate: string;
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
  requestDecision: "pending" | "approved" | "declined";
  supportDeclineReason: string;
};

const reasons = ["Price too high", "Location not suitable", "Property does not meet expectations", "Need different options", "Other"];

function eventStage(stage: StayStage) {
  if (stage === "pending_confirmation") return "options";
  if (stage === "confirmed") return "payment_required";
  return stage;
}

function DemoCheckout({ amount, place, pending, onPay }: { amount: string; place: string; pending: boolean; onPay: (last4: string) => void }) {
  const [name, setName] = useState("");
  const [card, setCard] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [problem, setProblem] = useState("");
  const digits = card.replace(/\D/g, "");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2) return setProblem("Enter the name on the card.");
    if (digits.length < 16) return setProblem("Enter the 16-digit card number.");
    if (!/^\d{2}\/\d{2}$/.test(expiry)) return setProblem("Enter the expiry as MM/YY.");
    if (cvc.replace(/\D/g, "").length < 3) return setProblem("Enter the 3-digit security code.");
    setProblem("");
    onPay(digits.slice(-4));
  }

  return (
    <form onSubmit={submit} className="mt-4 overflow-hidden rounded-2xl border border-[#d7e3f2] bg-[#f7fafc]">
      <div className="bg-[#102443] px-5 py-4 text-white">
        <p className="text-xs tracking-wide text-white/70">PAY ACCOMMODATION</p>
        <p className="mt-1 text-2xl font-bold">{amount}</p>
        <p className="mt-1 text-sm text-white/80">{place}</p>
      </div>
      <div className="grid gap-3 p-5">
        <label className="text-sm font-semibold">Name on card
          <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="cc-name" className="mt-1 h-11 w-full rounded-xl border border-[#d7e3f2] bg-white px-3 font-normal" />
        </label>
        <label className="text-sm font-semibold">Card number
          <input value={card} inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" onChange={(event) => setCard(event.target.value.replace(/[^\d ]/g, "").slice(0, 19))} className="mt-1 h-11 w-full rounded-xl border border-[#d7e3f2] bg-white px-3 font-normal tracking-wider" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-semibold">Expiry
            <input value={expiry} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" onChange={(event) => setExpiry(formatExpiry(event.target.value))} className="mt-1 h-11 w-full rounded-xl border border-[#d7e3f2] bg-white px-3 font-normal" />
          </label>
          <label className="text-sm font-semibold">CVC
            <input value={cvc} inputMode="numeric" autoComplete="cc-csc" placeholder="123" onChange={(event) => setCvc(event.target.value.replace(/\D/g, "").slice(0, 3))} className="mt-1 h-11 w-full rounded-xl border border-[#d7e3f2] bg-white px-3 font-normal" />
          </label>
        </div>
        {problem ? <p className="text-sm text-[#b42318]">{problem}</p> : null}
        <button type="submit" disabled={pending} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2463eb] text-sm font-semibold text-white">{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Pay {amount}</button>
        <p className="text-xs text-[#6d7f96]">Demo checkout. No card is charged. Use any 16-digit number.</p>
      </div>
    </form>
  );
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function MemberStay({ id }: { id: string }) {
  const paid = useSearchParams().get("paid") === "1";
  const [stay, setStay] = useState<MemberStayData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState("");
  const [reason, setReason] = useState(reasons[0]);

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
    setNotice(action === "accept" ? "Sent to the support team for approval." : action === "demo_pay" ? "Demo payment received. Waiting for the support team to confirm it." : "The support team will look again.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  if (error && !stay) return <p className="rounded-2xl bg-white p-6 text-sm text-[#b42318]">{error}</p>;
  if (!stay) return <p className="text-sm text-[#6d7f96]">Loading your request…</p>;

  const current = simpleStageIndex(stay.stage);
  const viewing = stay.stage === "options" || stay.stage === "pending_confirmation";
  const place = [stay.city, stay.area, stay.postcodeDistrict].filter(Boolean).join(", ");
  const rows = [
    ["Name of place", place],
    ["Move-in", stay.moveInDate],
    ["Guests", stay.occupants],
    ["Budget", stay.budget],
    ["Home", stay.accommodationType],
    ["Furnished", stay.furnished],
    ["Additional requirements", stay.notes],
  ];

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <header>
        <Link href="/dashboard/bookings" className="text-sm font-semibold text-[#2463eb]">My requests</Link>
        <h1 className="mt-2 text-2xl font-bold">{stay.stageLabel}</h1>
        <p className="mt-2 text-sm leading-6 text-[#52667c]">{stay.message}</p>
        <p className="mt-2 text-xs text-[#6d7f96]">Request {stay.id}</p>
      </header>
      {stay.requestDecision === "declined" ? (
        <section className="rounded-2xl border border-[#f3c3c8] bg-[#fff6f7] p-5">
          <h2 className="font-semibold text-[#9f2230]">Request declined</h2>
          <p className="mt-2 text-sm leading-6">{stay.supportDeclineReason || "The support team declined this request."}</p>
        </section>
      ) : null}
      {notice ? <p className="rounded-xl bg-[#e8f8f1] px-4 py-3 text-sm">{notice}</p> : null}
      {error ? <p className="text-sm text-[#b42318]">{error}</p> : null}
      <section className="rounded-[20px] border border-[#e6ecf3] bg-white px-5 py-6">
        <h2 className="text-lg font-bold text-[#102443]">Progress</h2>
        <ol className="mt-6">
          {simpleStages.map((item, index) => {
            const done = index < current;
            const active = index === current;
            const event = [...(stay.events ?? [])].reverse().find((entry) => eventStage(entry.stage) === item.id);
            const last = index === simpleStages.length - 1;
            return (
              <li key={item.id} className="grid grid-cols-[28px_1fr] gap-4">
                <div className="flex flex-col items-center">
                  <span className={`grid h-7 w-7 place-items-center rounded-full ${done || active ? "bg-[#2463eb] text-white" : "bg-[#e8eef5]"}`}>
                    {done ? <Check className="h-3.5 w-3.5" /> : <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-white" : "bg-[#c5d2e0]"}`} />}
                  </span>
                  {last ? null : <span className={`my-1 w-px flex-1 ${done ? "bg-[#2463eb]" : "bg-[#e6ecf3]"}`} style={{ minHeight: 28 }} />}
                </div>
                <div className={last ? "" : "pb-6"}>
                  <p className={`text-sm font-bold ${done || active ? "text-[#102443]" : "text-[#8aa0b8]"}`}>{item.label}</p>
                  <p className="mt-1 text-xs text-[#6d7f96]">{event ? `${when(event.at)} · ${event.actor}` : active ? "In progress" : done ? "Passed" : "Not reached yet."}</p>
                  {event ? <p className="mt-1 text-sm leading-6 text-[#334e68]">{event.body}</p> : active ? <p className="mt-1 text-sm leading-6 text-[#334e68]">{stay.message}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="rounded-2xl border border-[#e6ecf3] bg-white p-5">
        <h2 className="font-semibold">What you requested</h2>
        <dl className="mt-3 grid gap-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 text-sm">
              <dt className="text-[#6d7f96]">{label}</dt>
              <dd className="text-right">{value || "Not provided yet"}</dd>
            </div>
          ))}
        </dl>
      </section>
      {viewing ? (
        <section className="grid gap-3">
          <h2 className="font-semibold">The place from the support team</h2>
          {stay.options.length === 0 ? <p className="text-sm text-[#6d7f96]">No place yet.</p> : stay.options.slice(0, 1).map((option) => (
            <article key={option.id} className="rounded-2xl border border-[#e6ecf3] bg-white p-4">
              {option.images.length > 0 ? (
                <div className="mb-3 grid gap-2 sm:grid-cols-2">
                  {option.images.map((url) => <img key={url} src={url} alt="" className="h-40 w-full rounded-xl object-cover" />)}
                </div>
              ) : null}
              <p className="font-semibold">{option.name}</p>
              <p className="mt-1 text-sm text-[#6d7f96]">{option.address || option.location}</p>
              <p className="mt-2 text-sm">{option.description || "No description yet."}</p>
              <dl className="mt-3 grid gap-1 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Rent</dt><dd>{formatPounds(option.totalPence)}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Deposit</dt><dd>{option.depositPence ? formatPounds(option.depositPence) : "Not provided yet"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Bedrooms</dt><dd>{option.bedrooms || "Not provided yet"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Bathrooms</dt><dd>{option.bathrooms || "Not provided yet"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Bills</dt><dd>{option.bills || "Not provided yet"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Parking</dt><dd>{option.parking ? "Parking space" : "No parking listed"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Wi-Fi</dt><dd>{option.wifi ? "Included" : "Not listed"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Furnished</dt><dd>{option.furnished || "Not provided yet"}</dd></div>
              </dl>
              {option.amenities ? <p className="mt-2 text-sm">Amenities: {option.amenities}</p> : null}
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <button type="button" disabled={pending === "accept"} onClick={() => void act("accept", { optionId: option.id, agreed: true })} className="h-10 rounded-xl bg-[#2463eb] px-4 text-sm font-semibold text-white">Accept</button>
                <label className="text-sm">Reason
                  <select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 block h-10 rounded-xl border border-[#e6ecf3] bg-white px-3">
                    {reasons.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </label>
                <button type="button" disabled={pending === "decline"} onClick={() => void act("decline", { reason })} className="h-10 rounded-xl border border-[#e6ecf3] bg-white px-4 text-sm font-semibold">Decline</button>
              </div>
            </article>
          ))}
        </section>
      ) : null}
      {stay.selected && !viewing ? (
        <section className="rounded-2xl border border-[#e6ecf3] bg-white p-5">
          <h2 className="font-semibold">Selected place</h2>
          <p className="mt-2">{stay.selected.name}</p>
          <p className="text-sm text-[#6d7f96]">{stay.selected.address || stay.selected.location}</p>
          <p className="mt-1 text-sm">{formatPounds(stay.selected.totalPence)}</p>
        </section>
      ) : null}
      {stay.stage === "payment_required" && stay.selected ? (
        <section className="rounded-2xl border border-[#e6ecf3] bg-white p-5">
          <h2 className="font-semibold">Payment</h2>
          <p className="mt-2 text-sm">Amount {formatPounds(stay.selected.totalPence)}</p>
          {stay.payment.status === "paid" ? <p className="mt-2 text-sm">Paid. Waiting for the support team to confirm.</p> : <DemoCheckout amount={formatPounds(stay.selected.totalPence)} place={stay.selected.name} pending={pending === "demo_pay"} onPay={(last4) => void act("demo_pay", { last4 })} />}
        </section>
      ) : null}
      {stay.stage === "completed" && stay.selected ? (
        <section className="rounded-2xl border border-[#e6ecf3] bg-white p-5">
          <h2 className="font-semibold">Completed</h2>
          <p className="mt-2 text-sm">Booking {stay.confirmationNumber || stay.id}</p>
          <p className="mt-1 text-sm text-[#6d7f96]">The full accommodation details were emailed to you.</p>
          {stay.selected.images[0] ? <img src={stay.selected.images[0]} alt="" className="mt-3 h-40 w-full rounded-xl object-cover" /> : null}
          <dl className="mt-3 grid gap-1 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Place</dt><dd>{stay.selected.name}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Address</dt><dd className="text-right">{stay.selected.address || stay.selected.location}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Paid</dt><dd>{formatPounds(stay.payment.amountPence || stay.selected.totalPence)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Bills</dt><dd>{stay.selected.bills || "Not provided yet"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-[#6d7f96]">Parking</dt><dd>{stay.selected.parking ? "Parking space" : "No parking listed"}</dd></div>
          </dl>
        </section>
      ) : null}
    </div>
  );
}
