"use client";

import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";
import { rememberBooking, toDashBooking } from "@/lib/dashboard/model";
import { formatMinutes, formatPence } from "@/lib/pickup/money";
import { customerFareLines } from "@/lib/pickup/pricing";
import type { PickupBooking } from "@/lib/pickup/types";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import { DriverCard } from "./driver-card";
import { LiveTripMap } from "./live-trip-map";
import { RideChat } from "./ride-chat";
import { TripReview } from "./trip-review";

export function ConfirmationView({ bookingId, sessionId }: { bookingId: string; sessionId?: string }) {
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(!sessionId);
  const [emailOpen, setEmailOpen] = useState(false);
  const bookingQuery = useQuery({
    queryKey: ["pickup-booking", bookingId, ready],
    enabled: ready,
    refetchInterval: (query) => (["pending_driver", "assignment_pending", "driver_assigned", "preparing", "en_route", "picked_up"].includes(query.state.data?.status || "") ? 8000 : false),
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

  useEffect(() => {
    if (!sessionId) return;
    const timer = window.setInterval(() => {
      void fetch("/api/pickup/payments/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, sessionId }),
      }).then(() => bookingQuery.refetch());
    }, 4000);
    return () => window.clearInterval(timer);
  }, [bookingId, bookingQuery, sessionId]);

  const booking = bookingQuery.data;
  const [confirming, setConfirming] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [liveStatus, setLiveStatus] = useState("");
  const [liveDriver, setLiveDriver] = useState("");

  useEffect(() => {
    const email = booking?.passenger.email ?? "";
    if (!bookingId || !email) return;
    let cancelled = false;
    async function loadLive() {
      const response = await fetch(`/api/pickup/bookings/${bookingId}/live?email=${encodeURIComponent(email)}`);
      const body = (await response.json().catch(() => null)) as { status?: string; driverName?: string } | null;
      if (!cancelled && response.ok && body?.status) {
        setLiveStatus(body.status);
        if (body.driverName) setLiveDriver(body.driverName);
      }
    }
    void loadLive();
    const timer = window.setInterval(() => void loadLive(), 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [bookingId, booking?.passenger.email]);

  useEffect(() => {
    if (!booking || booking.status === "awaiting_payment") return;
    rememberBooking(booking.passenger.email, toDashBooking(booking));
  }, [booking]);

  if (!ready || bookingQuery.isLoading) return <p className="px-5 py-16 text-center text-muted">Confirming your payment…</p>;
  if (!booking || booking.status === "awaiting_payment") return <p className="px-5 py-16 text-center text-muted">{bookingQuery.error?.message || "Waiting for the payment provider to confirm this payment."}</p>;

  const paidAt = booking.paidAt ? new Date(booking.paidAt).toLocaleString("en-GB", { timeZone: "Europe/London" }) : "";
  const rideStatus = (liveStatus || booking.status) as PickupBooking["status"];

  return (
    <motion.div className="mx-auto grid max-w-3xl gap-6 px-5 py-12" initial={reduce ? false : { opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} id="receipt">
      <header>
        <motion.p className="text-sm font-semibold text-primary" initial={reduce ? false : { scale: 0.8 }} animate={{ scale: 1 }}>Payment successful</motion.p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">Your Airport Pickup has been successfully booked.</h1>
        <p className="mt-3 text-muted">Our Operations Team will assign a professional driver before your scheduled arrival. You will receive your driver&apos;s details in the SettlingIn app as soon as a driver has been assigned or accepts your booking.</p>
      </header>
      <LiveTripMap bookingId={booking.id} email={booking.passenger.email} fallbackPath={booking.quote.path} />
      <section className="rounded-[1.5rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Booking details</h2>
        <dl className="mt-4 grid gap-3 text-sm">
          <Item label="Booking reference" value={booking.reference} />
          <Item label="Payment status" value="Payment successful" />
          <Item label="Payment method" value={booking.paymentMethod || "Demo Card"} />
          <Item label="Service" value="Airport Pickup Service" />
          {customerFareLines(booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId), booking.quote.miles).map((line) => (
            <Item key={line.label} label={line.label} value={formatPence(line.value)} />
          ))}
          <Item label="Total paid" value={formatPence(booking.totalPence)} />
          <Item label="Payment reference" value={booking.paymentReference} />
          <Item label="Payment date" value={paidAt} />
          <Item label="Passenger" value={`${booking.passenger.firstName} ${booking.passenger.lastName}`} />
          <Item label="Email" value={booking.passenger.email} />
          <Item label="Phone" value={booking.passenger.phone} />
          <Item label="Country of departure" value={booking.flight.departureCountry} />
          <Item label="Airport" value={booking.flight.airportLabel} />
          <Item label="Arrival" value={`${booking.flight.arrivalDate} ${booking.flight.arrivalTime}`} />
          <Item label="Passengers" value={String(booking.flight.passengers)} />
          <Item label="Luggage" value={String(booking.flight.largeBags)} />
          <Item label="Booking status" value={customerPickupStatus(rideStatus)} />
          <Item label="Destination" value={booking.destination.address || booking.destination.label} />
          <Item label="Vehicle" value={booking.vehicleName} />
          <Item label="Distance" value={`${booking.quote.miles.toFixed(1)} miles`} />
          <Item label="Driver time" value={formatMinutes(booking.quote.minutes)} />
          <div className="flex items-start justify-between gap-4">
            <dt className="text-muted">Driver</dt>
            <dd className="flex flex-wrap items-center justify-end gap-2 text-right font-medium">
              <span>{booking.driver?.name || liveDriver || "Waiting for Driver"}</span>
              {booking.driver?.verified ? <VerifiedPartnerBadge /> : null}
            </dd>
          </div>
        </dl>
      </section>
      {booking.driver ? <DriverCard driver={booking.driver} /> : liveDriver ? <p className="rounded-[1.5rem] border border-border bg-card px-5 py-4 text-sm font-semibold">Your driver is {liveDriver}.</p> : <p className="rounded-[1.5rem] border border-border bg-card px-5 py-4 text-sm text-muted">Waiting for Driver. Driver details appear here after a partner accepts the booking or an administrator assigns a driver who confirms.</p>}
      {rideStatus === "en_route" ? <p className="rounded-[1.5rem] border border-border bg-lavender px-5 py-4 text-sm font-semibold">Trip Started. Your driver is on the way, and the live map shows their progress and estimated arrival time.</p> : null}
      {rideStatus === "picked_up" ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">Confirm this ride</h2>
          <p className="mt-2 text-sm leading-6 text-muted">Your driver marked this airport pickup as completed. Confirm it so the Support Team can see that both of you agree the ride finished.</p>
          {confirmMessage ? <p className="mt-3 text-sm font-semibold">{confirmMessage}</p> : null}
          <button
            type="button"
            disabled={confirming}
            className="mt-4 min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            onClick={() => {
              setConfirming(true);
              setConfirmMessage("");
              void fetch(`/api/pickup/bookings/${booking.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: booking.passenger.email, action: "confirm" }),
              }).then(async (response) => {
                const body = (await response.json().catch(() => null)) as { message?: string } | null;
                setConfirming(false);
                if (!response.ok) {
                  setConfirmMessage(body?.message || "This ride could not be confirmed.");
                  return;
                }
                setConfirmMessage("You confirmed this ride. The Support Team can see both confirmations.");
                await bookingQuery.refetch();
              });
            }}
          >
            {confirming ? "Confirming…" : "I confirm this ride is complete"}
          </button>
        </section>
      ) : null}
      {rideStatus === "completed" ? <p className="rounded-[1.5rem] border border-border bg-card px-5 py-4 text-sm font-semibold">Your airport pickup is complete. Please leave a rating, a review, and an optional tip.</p> : null}
      {rideStatus === "completed" ? <TripReview bookingId={booking.id} /> : null}
      {booking.driver ? <RideChat jobId={booking.id} /> : null}
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard/bookings" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">View booking</Link>
        <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">Go to dashboard</Link>
        <button type="button" className="inline-flex min-h-12 items-center rounded-full border border-border px-5 text-sm font-semibold" onClick={() => window.print()}>Download receipt</button>
      </div>
      {booking.email ? (
        <section className="rounded-[1.5rem] border border-border bg-card p-6 text-sm">
          <p className="font-semibold">{booking.email.provider === "resend" ? "Confirmation email sent" : "Confirmation email ready"}</p>
          <p className="mt-2 text-muted">{booking.email.provider === "resend" ? `Sent to ${booking.email.to}.` : `Mail delivery is not connected on this preview, so the message for ${booking.email.to} is shown here.`}</p>
          <button type="button" className="mt-3 font-semibold text-primary" onClick={() => setEmailOpen((open) => !open)}>{emailOpen ? "Hide email" : "Read confirmation email"}</button>
          {emailOpen ? <iframe title="Booking confirmation email" className="mt-4 h-96 w-full rounded-2xl bg-white" srcDoc={booking.email.html} /> : null}
        </section>
      ) : null}
    </motion.div>
  );
}

function customerPickupStatus(status: PickupBooking["status"]) {
  if (status === "pending_driver" || status === "assignment_pending") return "Waiting for Driver";
  if (status === "driver_assigned") return "Driver Assigned";
  if (status === "preparing") return "Driver Preparing for Pickup";
  if (status === "en_route") return "Trip Started";
  if (status === "picked_up") return "Passenger Picked Up";
  if (status === "completed") return "Trip Completed";
  if (status === "cancelled") return "Cancelled";
  return "Booking Confirmed";
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}
