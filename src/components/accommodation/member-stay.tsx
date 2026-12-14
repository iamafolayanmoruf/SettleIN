"use client";

import { Loader2 } from "lucide-react";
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
  options: PublicOption[];
  selected: PublicOption | null;
  payment: { status: string; amountPence: number; transactionId: string; paidAt: string; method: string };
  confirmationNumber: string;
};

const reasons = ["Price too high", "Location not suitable", "Property does not meet expectations", "Need different options", "Other"];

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
    setNotice(action === "accept" ? "Sent to the support team for approval." : "The support team will look again.");
    await load().catch((reason: Error) => setError(reason.message));
  }

  async function pay() {
    setPending("pay");
    const response = await fetch("/api/accommodation/workflow/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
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
    setNotice("Payment received. Waiting for the support team to confirm it.");
    await load().catch(() => undefined);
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
      {notice ? <p className="rounded-xl bg-[#e8f8f1] px-4 py-3 text-sm">{notice}</p> : null}
      {error ? <p className="text-sm text-[#b42318]">{error}</p> : null}
      <ol className="grid gap-2">
        {simpleStages.map((item, index) => (
          <li key={item.id} className={`rounded-xl border px-4 py-3 text-sm ${index === current ? "border-[#2463eb] bg-white font-semibold" : "border-[#e6ecf3] bg-white text-[#6d7f96]"}`}>
            {index + 1}. {item.label}{index < current ? " — done" : index === current ? " — current" : ""}
          </li>
        ))}
      </ol>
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
          <h2 className="font-semibold">Places from the support team</h2>
          {stay.options.length === 0 ? <p className="text-sm text-[#6d7f96]">No places yet.</p> : stay.options.map((option) => (
            <article key={option.id} className="rounded-2xl border border-[#e6ecf3] bg-white p-4">
              <p className="font-semibold">{option.name}</p>
              <p className="mt-1 text-sm text-[#6d7f96]">{option.address || option.location}</p>
              <p className="mt-2 text-sm">{option.description || "No description yet."}</p>
              <p className="mt-2 text-sm">{option.bedrooms || "—"} bed · {option.bathrooms || "—"} bath · {formatPounds(option.totalPence)}</p>
              {option.amenities ? <p className="mt-1 text-sm">Amenities: {option.amenities}</p> : null}
              <button type="button" disabled={pending === "accept"} onClick={() => void act("accept", { optionId: option.id, agreed: true })} className="mt-3 h-10 rounded-xl bg-[#2463eb] px-4 text-sm font-semibold text-white">Accept accommodation</button>
            </article>
          ))}
          <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void act("decline", { reason }); }}>
            <label className="text-sm">Decline
              <select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 block h-10 rounded-xl border border-[#e6ecf3] bg-white px-3">
                {reasons.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <button type="submit" disabled={pending === "decline"} className="h-10 rounded-xl border border-[#e6ecf3] bg-white px-4 text-sm font-semibold">Decline</button>
          </form>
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
          {stay.payment.status === "paid" ? <p className="mt-2 text-sm">Paid. Waiting for the support team to confirm.</p> : (
            <button type="button" onClick={() => void pay()} disabled={pending === "pay"} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-[#2463eb] px-4 text-sm font-semibold text-white">{pending === "pay" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Pay now</button>
          )}
        </section>
      ) : null}
      {stay.stage === "completed" ? (
        <section className="rounded-2xl border border-[#e6ecf3] bg-white p-5">
          <h2 className="font-semibold">Completed</h2>
          <p className="mt-2 text-sm">Booking {stay.confirmationNumber || stay.id}</p>
          <p className="text-sm text-[#6d7f96]">A receipt and the accommodation details were sent to your email.</p>
        </section>
      ) : null}
    </div>
  );
}
