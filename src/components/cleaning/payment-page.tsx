"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cleaningStatusLabel, durationLabel, formatPounds } from "@/lib/cleaning/catalog";
import type { CleaningBooking } from "@/lib/cleaning/store";

export function CleaningPaymentPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [booking, setBooking] = useState<CleaningBooking | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sessionId = search.get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch(`/api/cleaning/bookings/${params.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reconcile", sessionId }),
        });
      }
      const response = await fetch(`/api/cleaning/bookings/${params.id}`);
      if (response.status === 401) {
        router.replace(`/login?next=/cleaning/pay/${params.id}`);
        return;
      }
      const body = (await response.json()) as { booking?: CleaningBooking; message?: string };
      if (!response.ok || !body.booking) {
        setError(body.message || "That booking could not be loaded.");
        return;
      }
      setBooking(body.booking);
    })();
  }, [params.id, router, search]);

  async function pay() {
    setPending(true);
    setError("");
    const response = await fetch("/api/cleaning/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: params.id }),
    });
    const body = (await response.json()) as { url?: string; message?: string; mode?: string };
    setPending(false);
    if (body.url) {
      window.location.href = body.url;
      return;
    }
    setMessage(body.message || "Card payment is not available right now. Your booking is saved as Awaiting Payment.");
  }

  if (error) return <p className="px-5 py-12 text-sm text-red-700">{error}</p>;
  if (!booking) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  if (booking.paymentStatus === "paid") {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <h1 className="text-3xl font-semibold">Booking Confirmed</h1>
        <p className="mt-3 text-sm leading-6 text-muted">Your payment has been verified and the booking is confirmed.</p>
        <Link href={`/cleaning/bookings/${booking.id}`} className="mt-6 inline-flex font-semibold text-primary">View booking</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto grid max-w-xl gap-4 px-5 py-12">
      <h1 className="text-3xl font-semibold">Pay for your cleaning</h1>
      <p className="text-sm leading-6 text-muted">Good news! We&apos;ve found a cleaner for your request. Please review the quotation below and complete payment to confirm your booking.</p>
      <dl className="grid gap-2 rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
        <div><dt className="font-semibold">Cleaner Name</dt><dd>{booking.cleanerName || "To be confirmed"}</dd></div>
        <div><dt className="font-semibold">Rating</dt><dd>{booking.cleanerRating ? booking.cleanerRating.toFixed(1) : "No reviews yet"}</dd></div>
        <div><dt className="font-semibold">Cleaning Service</dt><dd>{booking.cleaningType}</dd></div>
        <div><dt className="font-semibold">Date</dt><dd>{booking.preferredDate}</dd></div>
        <div><dt className="font-semibold">Time</dt><dd>{booking.preferredTime}</dd></div>
        <div><dt className="font-semibold">Duration</dt><dd>{durationLabel(booking.durationHours)}</dd></div>
        <div><dt className="font-semibold">Total Price</dt><dd>{formatPounds(booking.amountPence)}</dd></div>
        <div><dt className="font-semibold">Status</dt><dd>{cleaningStatusLabel(booking.status)}</dd></div>
      </dl>
      {booking.quoteNote ? <p className="text-sm leading-6">{booking.quoteNote}</p> : null}
      <Button type="button" disabled={pending || booking.amountPence < 100} onClick={() => void pay()}>{pending ? "Starting payment…" : "Pay Now"}</Button>
      {message ? <p className="text-sm leading-6 text-muted">{message}</p> : null}
      {search.get("cancelled") === "1" ? <p className="text-sm text-muted">Payment was cancelled. The booking is still awaiting payment.</p> : null}
    </div>
  );
}
