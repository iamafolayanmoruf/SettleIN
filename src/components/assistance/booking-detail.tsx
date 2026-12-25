"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { assistantStatusLabel, formatPounds } from "@/lib/assistance/catalog";
import type { AssistantBooking } from "@/lib/assistance/store";

export function AssistantBookingDetail() {
  const params = useParams<{ id: string }>();
  const [booking, setBooking] = useState<AssistantBooking | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/assistance/bookings/${params.id}`).then(async (response) => {
      const body = (await response.json()) as { booking?: AssistantBooking; message?: string };
      if (!response.ok || !body.booking) {
        setError(body.message || "That booking could not be loaded.");
        return;
      }
      setBooking(body.booking);
    });
  }, [params.id]);

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!booking) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  const paid = booking.paymentStatus === "paid";

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <Link href="/assistance/bookings" className="text-sm font-semibold text-primary">My Personal Assistant bookings</Link>
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">{booking.reference}</h1>
      <p className="text-sm">{assistantStatusLabel(booking.status)}</p>
      {booking.assistantName ? (
        <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
          {booking.assistantPhoto ? <img src={booking.assistantPhoto} alt="" className="h-16 w-16 rounded-2xl object-cover" /> : null}
          <p><span className="font-semibold">Personal Assistant:</span> {booking.assistantName}</p>
          <p><span className="font-semibold">Experience:</span> {booking.assistantYears} years</p>
          <p><span className="font-semibold">Date and time:</span> {[booking.preferredDate, booking.appointmentTime].filter(Boolean).join(" ")}</p>
          <p><span className="font-semibold">Service:</span> {booking.taskDescription}</p>
          {booking.amountPence ? <p><span className="font-semibold">Total amount:</span> {formatPounds(booking.amountPence)}</p> : null}
          {booking.userNote ? <p>{booking.userNote}</p> : null}
        </section>
      ) : (
        <p className="text-sm leading-6">Your request has been received successfully. Our team is now searching for a suitable Personal Assistant in your area. You&apos;ll receive a notification once we&apos;ve found one.</p>
      )}
      {booking.amountPence >= 100 && !paid ? <Link href={`/assistance/pay/${booking.id}`} className="inline-flex min-h-12 w-fit items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Pay Now</Link> : null}
      {paid ? (
        <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
          <h2 className="text-lg font-semibold">Booking confirmed</h2>
          <p><span className="font-semibold">Full name:</span> {booking.assistantName}</p>
          <p><span className="font-semibold">Phone number:</span> {booking.assistantPhone || "Not provided"}</p>
          <p><span className="font-semibold">Email address:</span> {booking.assistantEmail || "Not available"}</p>
          <p><span className="font-semibold">Booking reference:</span> {booking.reference}</p>
          <p><span className="font-semibold">Appointment:</span> {[booking.preferredDate, booking.appointmentTime].filter(Boolean).join(" ")}</p>
          <a href={`/api/assistance/receipt/${booking.id}`} className="font-semibold text-primary">Download payment receipt</a>
        </section>
      ) : null}
    </div>
  );
}
