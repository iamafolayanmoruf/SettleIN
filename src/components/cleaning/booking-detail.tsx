"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cleaningStatusLabel, durationLabel, formatPounds } from "@/lib/cleaning/catalog";
import type { CleaningBooking } from "@/lib/cleaning/store";

export function CleaningBookingDetail() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const [booking, setBooking] = useState<CleaningBooking | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState("5");
  const [body, setBody] = useState("");
  const [issue, setIssue] = useState("");

  async function load() {
    const response = await fetch(`/api/cleaning/bookings/${params.id}`);
    const payload = (await response.json()) as { booking?: CleaningBooking; message?: string };
    if (!response.ok || !payload.booking) {
      setError(payload.message || "That booking could not be loaded.");
      return;
    }
    setBooking(payload.booking);
  }

  useEffect(() => {
    void load();
    // Load once for this booking id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function cancel() {
    const response = await fetch(`/api/cleaning/bookings/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel", reason: "Cancelled by the customer" }),
    });
    const payload = (await response.json()) as { message?: string };
    if (!response.ok) setError(payload.message || "The booking could not be cancelled.");
    else void load();
  }

  async function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("rating", rating);
    form.set("body", body);
    form.set("issue", issue);
    const response = await fetch(`/api/cleaning/bookings/${params.id}`, { method: "POST", body: form });
    const payload = (await response.json()) as { message?: string };
    setMessage(payload.message || (response.ok ? "Review saved." : "The review could not be saved."));
    if (response.ok) void load();
  }

  if (error) return <p className="px-5 py-12 text-sm text-red-700">{error}</p>;
  if (!booking) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  const paid = booking.paymentStatus === "paid";
  return (
    <div className="mx-auto grid max-w-2xl gap-4 px-5 py-12">
      <Link href="/cleaning/bookings" className="text-sm font-semibold text-primary">My Cleaning Bookings</Link>
      <h1 className="text-3xl font-semibold">{booking.reference}</h1>
      {search.get("received") === "1" ? <p className="rounded-2xl bg-lavender px-4 py-3 text-sm leading-6">Thank you! Your Cleaner Request has been received. Our team is now looking for a trusted cleaner in your area. We&apos;ll notify you once we&apos;ve found a suitable cleaner.</p> : null}
      <p className="text-sm">Status: {cleaningStatusLabel(booking.status)}</p>
      <p className="text-sm">{booking.cleaningType} · {durationLabel(booking.durationHours)} · {booking.preferredDate} {booking.preferredTime}</p>
      <p className="text-sm">{booking.address}</p>
      <p className="text-sm">Payment: {paid ? "Paid" : booking.paymentStatus ? "Awaiting payment" : "Not ready"}</p>
      {booking.amountPence ? <p className="text-sm">Total: {formatPounds(booking.amountPence)}</p> : null}
      {booking.status === "awaiting_payment" ? <Link href={`/cleaning/pay/${booking.id}`} className="font-semibold text-primary">Pay Now</Link> : null}
      {paid ? (
        <section className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm leading-6">
          <h2 className="font-semibold">Assigned cleaner</h2>
          <p>{booking.cleanerName}</p>
          {booking.companyName ? <p>{booking.companyName}</p> : null}
          {booking.cleanerPhone ? <p>{booking.cleanerPhone}</p> : null}
          {booking.cleanerEmail ? <p>{booking.cleanerEmail}</p> : null}
          {booking.arrivalTime ? <p>Estimated arrival: {booking.arrivalTime}</p> : null}
          <p>Booking reference: {booking.reference}</p>
          {booking.receiptNumber ? <p>Receipt: {booking.receiptNumber}</p> : null}
          <Link href="/dashboard/payments" className="font-semibold text-primary">Download invoice</Link>
        </section>
      ) : (
        <p className="text-sm text-muted">Cleaner contact details are shared after payment is confirmed.</p>
      )}
      <Link href="/dashboard/support" className="text-sm font-semibold text-primary">Contact support</Link>
      {!["cleaning_in_progress", "cleaning_completed", "cancelled"].includes(booking.status) ? <Button type="button" variant="secondary" onClick={() => void cancel()}>Cancel booking</Button> : null}
      {booking.status === "cleaning_completed" && !booking.review ? (
        <form className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5" onSubmit={(event) => void review(event)}>
          <h2 className="font-semibold">Rate the cleaner</h2>
          <label className="grid gap-1 text-sm font-semibold">Rating
            <select className="min-h-12 rounded-2xl border border-border px-4" value={rating} onChange={(event) => setRating(event.target.value)}>
              {["1", "2", "3", "4", "5"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Written feedback<textarea className="rounded-2xl border border-border px-4 py-3" value={body} onChange={(event) => setBody(event.target.value)} /></label>
          <label className="grid gap-1 text-sm font-semibold">Report an issue<textarea className="rounded-2xl border border-border px-4 py-3" value={issue} onChange={(event) => setIssue(event.target.value)} /></label>
          <label className="grid gap-1 text-sm font-semibold">Optional photo<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label>
          <Button type="submit">Submit review</Button>
        </form>
      ) : null}
      {booking.review ? <p className="text-sm">Your review: {booking.review.rating} stars. {booking.review.body}</p> : null}
      {message ? <p className="text-sm">{message}</p> : null}
    </div>
  );
}
