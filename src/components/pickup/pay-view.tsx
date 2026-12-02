"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadPickupDraft, type PickupDraft } from "@/lib/pickup/draft";
import { formatPence } from "@/lib/pickup/money";
import type { PickupBooking } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

const methods = ["Card", "Apple Pay", "Google Pay"] as const;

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

  async function pay(method: (typeof methods)[number]) {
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
      if (session.mode === "stripe" && session.url) {
        setMessage("Opening the secure Stripe page…");
        window.location.assign(session.url);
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
        <p className="mt-4 text-sm leading-6 text-muted">
          Visa, Mastercard, American Express and Maestro are accepted, including international cards Stripe supports. Apple Pay and Google Pay appear in the payment sheet when this device supports them.
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          {["Visa", "Mastercard", "Amex", "Maestro", "Apple Pay", "Google Pay"].map((brand) => (
            <span key={brand} className="rounded-full bg-card px-3 py-1">{brand}</span>
          ))}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {methods.map((method) => (
            <Button key={method} type="button" disabled={pending !== null} onClick={() => void pay(method)}>
              {pending === method ? "Working…" : method}
            </Button>
          ))}
        </div>
        {message ? <p className="mt-3 text-sm text-danger" role="alert">{message}</p> : null}
        <ul className="mt-6 flex flex-wrap gap-4 text-xs font-semibold text-muted">
          <li className="inline-flex items-center gap-1"><Lock className="h-3.5 w-3.5" aria-hidden="true" /> Secure payment</li>
          <li className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> SSL encrypted</li>
          <li>Powered by Stripe</li>
        </ul>
        <p className="mt-3 text-xs leading-5 text-muted">On this preview, choosing a method confirms the booking without charging a card. With Stripe connected, the same button opens Stripe Checkout.</p>
      </section>
    </motion.div>
  );
}
