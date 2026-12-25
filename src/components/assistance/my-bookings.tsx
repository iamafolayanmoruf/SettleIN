"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { assistantStatusLabel } from "@/lib/assistance/catalog";
import type { AssistantBooking } from "@/lib/assistance/store";

export function MyAssistantBookings() {
  const [bookings, setBookings] = useState<AssistantBooking[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/assistance/bookings").then(async (response) => {
      const body = (await response.json()) as { bookings?: AssistantBooking[]; message?: string };
      if (!response.ok) {
        setError(body.message || "Your bookings could not be loaded.");
        return;
      }
      setBookings(body.bookings ?? []);
    });
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error} <Link href="/login?next=/assistance/bookings" className="font-semibold text-primary">Sign in</Link></p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">My Personal Assistant bookings</h1>
      {bookings.length === 0 ? <p className="text-sm text-muted">You have not booked a Personal Assistant yet.</p> : null}
      <ul className="grid gap-3">
        {bookings.map((item) => (
          <li key={item.id} className="rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
            <p className="font-semibold">{item.reference}</p>
            <p className="text-muted">{item.city} · {assistantStatusLabel(item.status)}</p>
            <Link href={`/assistance/bookings/${item.id}`} className="mt-2 inline-flex font-semibold text-primary">View booking</Link>
          </li>
        ))}
      </ul>
      <Link href="/assistance" className="text-sm font-semibold text-primary">Find a Personal Assistant</Link>
    </div>
  );
}
