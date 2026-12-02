"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { formatPence } from "@/lib/pickup/money";
import type { PickupBooking } from "@/lib/pickup/types";
import { Button } from "@/components/ui/button";

export function PayView({ bookingId }: { bookingId: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const bookingQuery = useQuery({
    queryKey: ["pickup-booking", bookingId],
    queryFn: async () => {
      const response = await fetch(`/api/pickup/bookings/${bookingId}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Booking unavailable");
      return body.booking as PickupBooking;
    },
  });
  const booking = bookingQuery.data;

  async function pay(method: "Card" | "Apple Pay" | "Google Pay") {
    if (!booking) return;
    setPending(true);
    setMessage(null);
    const checkout = await fetch("/api/pickup/payments/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id }),
    });
    const session = await checkout.json();
    if (!checkout.ok) {
      setPending(false);
      setMessage(session.message || "Payment could not start.");
      return;
    }
    if (session.mode === "stripe" && session.url) {
      window.location.href = session.url;
      return;
    }
    const complete = await fetch("/api/pickup/payments/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: booking.id }),
    });
    const body = await complete.json();
    setPending(false);
    if (!complete.ok) {
      setMessage(body.message || "Payment was not completed.");
      return;
    }
    window.location.href = `/airport-pickup/confirmation/${booking.id}?method=${encodeURIComponent(method)}`;
  }

  if (bookingQuery.isLoading) return <p className="px-5 py-16 text-center text-muted">Opening your booking…</p>;
  if (bookingQuery.error || !booking) return <p className="px-5 py-16 text-center text-danger">{bookingQuery.error?.message || "Booking unavailable"}</p>;
  if (booking.status !== "awaiting_payment") {
    return (
      <div className="px-5 py-16 text-center">
        <p>This booking is already paid.</p>
        <Link href={`/airport-pickup/confirmation/${booking.id}`} className="mt-4 inline-flex font-semibold text-primary">
          View confirmation
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-12">
      <header>
        <p className="text-sm font-semibold text-primary">Review booking</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">Check the ride, then pay.</h1>
      </header>
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <dl className="grid gap-3 text-sm">
          <Item label="Pickup" value={booking.flight.airportLabel} />
          <Item label="Destination" value={booking.destination.address} />
          <Item label="When" value={`${booking.flight.arrivalDate} at ${booking.flight.arrivalTime}`} />
          <Item label="Vehicle" value={booking.vehicleName} />
          <Item label="Passenger" value={`${booking.passenger.firstName} ${booking.passenger.lastName}`} />
          <Item label="Total" value={formatPence(booking.totalPence)} />
        </dl>
      </section>
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Proceed to payment</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Card, Apple Pay and Google Pay are taken by Stripe when it is connected. On this preview, confirming does not charge a card.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(["Card", "Apple Pay", "Google Pay"] as const).map((method) => (
            <Button key={method} type="button" disabled={pending} onClick={() => void pay(method)}>
              {pending ? "Working…" : method}
            </Button>
          ))}
        </div>
        {message ? <p className="mt-3 text-sm text-danger">{message}</p> : null}
      </section>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
