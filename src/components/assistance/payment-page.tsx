"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPounds } from "@/lib/assistance/catalog";
import type { AssistantBooking } from "@/lib/assistance/store";

export function AssistantPaymentPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [booking, setBooking] = useState<AssistantBooking | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sessionId = search.get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch(`/api/assistance/bookings/${params.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => undefined);
      }
      const response = await fetch(`/api/assistance/bookings/${params.id}`);
      if (response.status === 401) {
        router.replace(`/login?next=/assistance/pay/${params.id}`);
        return;
      }
      const body = (await response.json()) as { booking?: AssistantBooking; message?: string };
      if (!response.ok || !body.booking) {
        setError(body.message || "That booking could not be loaded.");
        return;
      }
      setBooking(body.booking);
      if (body.booking.paymentStatus === "paid") router.replace(`/assistance/bookings/${body.booking.id}`);
    })();
  }, [params.id, router, search]);

  async function pay() {
    setPending(true);
    setError("");
    const response = await fetch("/api/assistance/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId: params.id }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    setPending(false);
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    setError(body?.message || "Card payment is not available right now. Contact details stay hidden until payment is verified.");
  }

  if (error && !booking) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!booking) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Pay {formatPounds(booking.amountPence)}</h1>
      <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
        <p><span className="font-semibold">Personal Assistant:</span> {booking.assistantName}</p>
        <p><span className="font-semibold">Experience:</span> {booking.assistantYears} years</p>
        <p><span className="font-semibold">Date and time:</span> {[booking.preferredDate, booking.appointmentTime].filter(Boolean).join(" ")}</p>
        <p><span className="font-semibold">Service:</span> {booking.taskDescription}</p>
        <p><span className="font-semibold">Total amount to pay:</span> {formatPounds(booking.amountPence)}</p>
        <p>Contact details are shared only after payment has been successfully verified.</p>
        <Button type="button" disabled={pending} onClick={() => void pay()}>{pending ? "Starting payment…" : "Pay Now"}</Button>
      </section>
      {search.get("cancelled") === "1" ? <p className="text-sm text-danger">Payment was cancelled. Contact details stay hidden until payment is verified.</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Link href={`/assistance/bookings/${booking.id}`} className="text-sm font-semibold text-primary">Back to booking</Link>
    </div>
  );
}
