"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cleaningStatusLabel, formatPounds } from "@/lib/cleaning/catalog";
import type { CleaningBooking } from "@/lib/cleaning/store";

export function MyCleaningBookings() {
  const [bookings, setBookings] = useState<CleaningBooking[] | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/cleaning/bookings").then(async (response) => {
      const body = (await response.json()) as { bookings?: CleaningBooking[]; message?: string };
      if (!response.ok) {
        setMessage(body.message || "Sign in to see your cleaning bookings.");
        setBookings([]);
        return;
      }
      setBookings(body.bookings ?? []);
    });
  }, []);

  if (!bookings) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  return (
    <div className="mx-auto grid max-w-4xl gap-4 px-5 py-12">
      <h1 className="text-3xl font-semibold">My Cleaning Bookings</h1>
      {message ? <p className="text-sm text-muted">{message} <Link href="/login?next=/cleaning/bookings" className="font-semibold text-primary">Sign in</Link></p> : null}
      {bookings.length === 0 && !message ? <p className="text-sm text-muted">You have no cleaning bookings yet.</p> : null}
      {bookings.map((booking) => (
        <Link key={booking.id} href={`/cleaning/bookings/${booking.id}`} className="rounded-[1.5rem] border border-border bg-surface p-5">
          <p className="font-semibold">{booking.reference}</p>
          <p className="mt-1 text-sm text-muted">{booking.cleaningType} · {booking.city} · {cleaningStatusLabel(booking.status)}</p>
          <p className="mt-1 text-sm">{booking.amountPence ? formatPounds(booking.amountPence) : "Price pending"} · {booking.preferredDate}</p>
        </Link>
      ))}
    </div>
  );
}
