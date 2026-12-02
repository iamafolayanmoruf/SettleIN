"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { rememberBooking } from "@/lib/dashboard/model";
import { formatPence } from "@/lib/pickup/money";
import type { PickupBooking } from "@/lib/pickup/types";

export function ConfirmationView({ bookingId, sessionId }: { bookingId: string; sessionId?: string }) {
  const [ready, setReady] = useState(!sessionId);
  const bookingQuery = useQuery({
    queryKey: ["pickup-booking", bookingId],
    enabled: ready,
    refetchInterval: (query) => (query.state.data?.status === "driver_assigned" ? false : 2000),
    queryFn: async () => {
      const response = await fetch(`/api/pickup/bookings/${bookingId}`);
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "Booking unavailable");
      return body.booking as PickupBooking;
    },
  });

  useEffect(() => {
    if (!sessionId) return;
    void fetch("/api/pickup/payments/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, sessionId }),
    }).finally(() => setReady(true));
  }, [bookingId, sessionId]);

  const booking = bookingQuery.data;

  useEffect(() => {
    if (!booking || booking.status === "awaiting_payment") return;
    const status = booking.status === "driver_assigned" ? "Confirmed" : "Pending";
    rememberBooking(booking.passenger.email, {
      id: booking.id,
      service: "Airport pickup",
      status,
      date: `${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`,
      amount: formatPence(booking.totalPence),
    });
  }, [booking]);
  if (!ready || bookingQuery.isLoading) return <p className="px-5 py-16 text-center text-muted">Confirming your payment…</p>;
  if (!booking) return <p className="px-5 py-16 text-center text-danger">{bookingQuery.error?.message || "Booking unavailable"}</p>;

  const assigned = booking.status === "driver_assigned" && booking.driver;

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-12">
      <header>
        <p className="text-sm font-semibold text-primary">Payment success</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">{assigned ? "Your driver is confirmed." : "Payment received. Finding a driver."}</h1>
        <p className="mt-3 text-muted">Reference {booking.id.slice(0, 8).toUpperCase()}</p>
      </header>
      <ol className="grid gap-2 text-sm sm:grid-cols-3">
        <Step label="Paid" done />
        <Step label="Driver assigned" done={Boolean(assigned)} />
        <Step label="Confirmation" done={Boolean(assigned)} />
      </ol>
      {assigned && booking.driver ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-6">
          <div className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-lavender text-lg font-semibold text-primary">{booking.driver.initials}</span>
            <div>
              <h2 className="text-xl font-semibold">{booking.driver.name}</h2>
              <p className="text-sm text-muted">
                {booking.driver.rating.toFixed(1)} rating · {booking.driver.model}
              </p>
              <p className="text-sm font-medium">{booking.driver.registration}</p>
            </div>
          </div>
          <p className="mt-4 text-sm">Estimated arrival at the terminal: {booking.driver.etaMinutes} min after landing.</p>
          <a href={`tel:${booking.driver.phone.replace(/\s/g, "")}`} className="mt-4 inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
            Contact driver
          </a>
          <p className="mt-2 text-xs text-muted">Live location tracking will sit on this booking once drivers are on the road.</p>
        </section>
      ) : (
        <section className="rounded-[1.5rem] border border-border bg-surface p-6">
          <p className="font-semibold">Pending driver assignment</p>
          <p className="mt-2 text-sm leading-6 text-muted">A driver near {booking.flight.airportLabel} is reviewing the job. This page updates on its own.</p>
          <span className="mt-4 inline-block h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
        </section>
      )}
      <section className="rounded-[1.5rem] border border-border bg-card p-6 text-sm">
        <p>
          {booking.flight.airportLabel} to {booking.destination.label}
        </p>
        <p className="mt-2 text-muted">
          {booking.flight.arrivalDate} at {booking.flight.arrivalTime}
          {booking.flight.flightNumber ? ` · ${booking.flight.flightNumber}` : ""}
        </p>
        <p className="mt-2 font-semibold">{formatPence(booking.totalPence)} paid</p>
      </section>
    </div>
  );
}

function Step({ label, done }: { label: string; done: boolean }) {
  return <li className={`rounded-full px-4 py-2 text-center font-semibold ${done ? "bg-primary text-primary-foreground" : "bg-card text-muted"}`}>{label}</li>;
}
