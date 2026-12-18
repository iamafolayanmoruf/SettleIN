"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadPickupDraft, type PickupDraft } from "@/lib/pickup/draft";
import { formatPence } from "@/lib/pickup/money";
import type { PickupBooking } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

const methods = ["Card", "Apple Pay", "Google Pay"] as const;

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function draftInput(draft: PickupDraft | null) {
  if (!draft) return null;
  return {
    airportId: draft.airportId,
    airportOther: draft.airportOther,
    destinationId: draft.destinationId,
    arrivalDate: draft.arrivalDate,
    arrivalTime: draft.arrivalTime,
    passengers: draft.passengers,
    largeBags: draft.largeBags,
    cabinBags: draft.cabinBags,
    promoCode: draft.promoCode,
    vehicleId: draft.vehicleId,
    addonIds: draft.addonIds,
    passenger: draft.passenger,
    departureCountry: draft.departureCountry,
    airline: draft.airline,
    flightNumber: draft.flightNumber,
    childSeat: draft.childSeat,
    assistance: draft.assistance,
    notes: draft.notes,
  };
}

export function PayView({ bookingId }: { bookingId?: string }) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState<PickupDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [method, setMethod] = useState<(typeof methods)[number]>("Card");
  const [cardName, setCardName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");

  useEffect(() => {
    if (bookingId) return;
    const saved = loadPickupDraft();
    if (!saved) {
      router.replace("/airport-pickup");
      return;
    }
    setDraft(saved);
  }, [bookingId, router]);

  const bookingQuery = useQuery({
    queryKey: ["pickup-booking", bookingId],
    enabled: Boolean(bookingId),
    queryFn: async () => {
      const response = await fetch(`/api/pickup/bookings/${bookingId}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Booking unavailable");
      return body.booking as PickupBooking;
    },
  });

  async function pay() {
    if (method === "Card") {
      if (cardName.trim().length < 2) return setMessage("Enter the name on the card.");
      if (cardNumber.replace(/\D/g, "").length < 16) return setMessage("Enter a 16-digit card number. Any number works for this demo.");
      if (!/^\d{2}\/\d{2}$/.test(expiry)) return setMessage("Enter the expiry as MM/YY.");
      if (cvc.replace(/\D/g, "").length < 3) return setMessage("Enter the 3-digit security code.");
    }
    setPending(method);
    setMessage(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const payload = bookingId ? { bookingId, method } : { draft: draftInput(draft), method };
      const checkout = await fetch("/api/pickup/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const session = await checkout.json().catch(() => ({ message: "Payment did not respond. Try again." }));
      if (!checkout.ok) {
        setMessage(session.message || "Payment could not start.");
        return;
      }
      const paidId = session.booking?.id || session.holdId || bookingId;
      if (!paidId) {
        setMessage("Payment finished without a booking reference. Try again.");
        return;
      }
      window.location.assign(`/airport-pickup/confirmation/${paidId}?method=${encodeURIComponent(method)}`);
    } catch {
      setMessage("Payment took too long and did not go through. Check the connection and try again.");
    } finally {
      window.clearTimeout(timer);
      setPending(null);
    }
  }

  if (bookingId && bookingQuery.isLoading) return <p className="px-5 py-16 text-center text-muted">Opening secure payment…</p>;
  if (bookingId && bookingQuery.error) return <p className="px-5 py-16 text-center text-danger">{bookingQuery.error.message}</p>;
  if (!bookingId && !draft) return <p className="px-5 py-16 text-center text-muted">Opening secure payment…</p>;
  const total = bookingQuery.data?.totalPence ?? draft?.totalPence ?? 0;
  const summary = bookingQuery.data
    ? `${bookingQuery.data.flight.departureCountry} · ${bookingQuery.data.flight.airportLabel}`
    : `${draft?.departureCountry} · ${draft?.quote.origin.label}`;

  if (bookingQuery.data && bookingQuery.data.status !== "awaiting_payment") {
    return (
      <div className="px-5 py-16 text-center">
        <p>This booking is already paid.</p>
        <Link href={`/airport-pickup/confirmation/${bookingQuery.data.id}`} className="mt-4 inline-flex font-semibold text-primary">
          View confirmation
        </Link>
      </div>
    );
  }

  return (
    <motion.div className="mx-auto grid max-w-3xl gap-6 px-5 py-12" initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <header>
        <p className="text-sm font-semibold text-primary">Step 3 of 3</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">Pay securely.</h1>
        <p className="mt-3 text-muted">{summary}</p>
      </header>
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <p className="text-sm text-muted">Total amount payable</p>
        <p className="mt-1 text-3xl font-semibold">{formatPence(total)}</p>
        <p className="mt-4 text-sm font-semibold">Payment method</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Payment method">
          {methods.map((item) => (
            <button key={item} type="button" role="radio" aria-checked={method === item} disabled={pending !== null} onClick={() => setMethod(item)} className={`min-h-16 rounded-2xl border px-4 text-sm font-semibold ${method === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
              {item}
            </button>
          ))}
        </div>
        {method === "Card" ? (
          <div className="mt-4 grid gap-3">
            <label className="text-sm font-semibold">Name on card
              <input value={cardName} onChange={(event) => setCardName(event.target.value)} autoComplete="cc-name" className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="text-sm font-semibold">Card number
              <input value={cardNumber} inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" onChange={(event) => setCardNumber(event.target.value.replace(/[^\d ]/g, "").slice(0, 19))} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal tracking-wider" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold">Expiry
                <input value={expiry} inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY" onChange={(event) => setExpiry(formatExpiry(event.target.value))} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
              </label>
              <label className="text-sm font-semibold">CVC
                <input value={cvc} inputMode="numeric" autoComplete="cc-csc" placeholder="123" onChange={(event) => setCvc(event.target.value.replace(/\D/g, "").slice(0, 3))} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
              </label>
            </div>
          </div>
        ) : null}
        <Button type="button" className="mt-5 w-full" disabled={pending !== null} onClick={() => void pay()}>
          {pending ? "Working…" : `Pay ${formatPence(total)} with ${method}`}
        </Button>
        {message ? <p className="mt-3 text-sm text-danger" role="alert">{message}</p> : null}
        <p className="mt-3 text-xs leading-5 text-muted">Demo payment. No card is charged. Any 16-digit number is accepted.</p>
      </section>
    </motion.div>
  );
}
