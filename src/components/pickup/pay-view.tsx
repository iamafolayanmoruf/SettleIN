"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { loadPickupDraft, type PickupDraft } from "@/lib/pickup/draft";
import { formatPence } from "@/lib/pickup/money";
import { customerFareLines } from "@/lib/pickup/pricing";
import type { PickupBooking, RouteQuote } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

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
  const [pending, setPending] = useState(false);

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
    setPending(true);
    setMessage(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const payload = bookingId ? { bookingId } : { draft: draftInput(draft) };
      const checkout = await fetch("/api/pickup/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const session = await checkout.json().catch(() => ({ message: "Payment did not respond. Try again." }));
      if (checkout.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(bookingId ? `/airport-pickup/pay/${bookingId}` : "/airport-pickup/pay")}`);
        return;
      }
      if (!checkout.ok || !session.url) {
        setMessage(session.message || "Payment could not start. Your booking is saved as Payment Pending.");
        return;
      }
      window.location.assign(session.url);
    } catch {
      setMessage("Payment took too long and did not go through. Check the connection and try again.");
    } finally {
      window.clearTimeout(timer);
      setPending(false);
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
        {bookingQuery.data ? <FareBits booking={bookingQuery.data} /> : draft?.quote ? <FareBits booking={{ vehicleId: draft.vehicleId, quote: draft.quote, totalPence: draft.totalPence }} /> : null}
        <p className="mt-4 text-sm leading-6 text-muted">This is a demo payment. Choose any payment method on the next screen. No money is taken.</p>
        <Button type="button" className="mt-5 w-full" disabled={pending} onClick={() => void pay()}>
          {pending ? "Working…" : `Pay ${formatPence(total)}`}
        </Button>
        {message ? <p className="mt-3 text-sm text-danger" role="alert">{message}</p> : null}
      </section>
    </motion.div>
  );
}

function FareBits({ booking }: { booking: { vehicleId: string; quote: RouteQuote; totalPence: number } }) {
  const fare = booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId);
  return (
    <dl className="mt-4 grid gap-2 text-sm">
      {customerFareLines(fare, booking.quote.miles).map((line) => (
        <div key={line.label} className="flex justify-between gap-4">
          <dt className="text-muted">{line.label}</dt>
          <dd className="font-medium">{formatPence(line.value)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 font-semibold">
        <dt>Customer Total</dt>
        <dd>{formatPence(booking.totalPence)}</dd>
      </div>
    </dl>
  );
}
