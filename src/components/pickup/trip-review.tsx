"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const tips = [
  { label: "No Tip", pence: 0 },
  { label: "£2", pence: 200 },
  { label: "£5", pence: 500 },
  { label: "£10", pence: 1000 },
  { label: "£20", pence: 2000 },
];

export function TripReview({ bookingId }: { bookingId: string }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [tipPence, setTipPence] = useState(0);
  const [custom, setCustom] = useState("");
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch(`/api/pickup/review?bookingId=${encodeURIComponent(bookingId)}`).then(async (response) => {
      const body = (await response.json().catch(() => null)) as { review?: { rating: number } | null } | null;
      if (body?.review) setDone(true);
    });
    const sessionId = new URLSearchParams(window.location.search).get("tip_session");
    if (sessionId) {
      void fetch(`/api/pickup/bookings/${bookingId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "tip-reconcile", sessionId }),
      });
    }
  }, [bookingId]);

  async function submit() {
    setPending(true);
    setMessage("");
    const amount = custom.trim() ? Math.round(Number(custom) * 100) : tipPence;
    const response = await fetch("/api/pickup/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, rating, comment, tipPence: Number.isFinite(amount) ? amount : 0 }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    setPending(false);
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    if (!response.ok) {
      setMessage(body?.message || "The review could not be saved.");
      return;
    }
    setDone(true);
    setMessage(body?.message || "Thank you. Your review has been saved.");
  }

  if (done) return <p className="rounded-[1.5rem] border border-border bg-card px-5 py-4 text-sm font-semibold">Thank you. Your review has been saved.</p>;

  return (
    <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold">How was your Airport Pickup?</h2>
      <div className="flex gap-2">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} type="button" aria-label={`${value} stars`} onClick={() => setRating(value)} className={`text-2xl ${rating >= value ? "text-primary" : "text-muted"}`}>★</button>
        ))}
      </div>
      <label className="grid gap-2 text-sm font-semibold">
        Review
        <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={5} placeholder="Tell us about your experience with your driver." className="rounded-2xl border border-border bg-background px-4 py-3 font-normal" />
      </label>
      <div className="grid gap-2">
        <p className="text-sm font-semibold">Would you like to leave your driver a tip?</p>
        <div className="flex flex-wrap gap-2">
          {tips.map((tip) => (
            <button key={tip.label} type="button" onClick={() => { setTipPence(tip.pence); setCustom(""); }} className={`rounded-full px-4 py-2 text-sm font-semibold ${tipPence === tip.pence && !custom ? "bg-primary text-primary-foreground" : "bg-card"}`}>{tip.label}</button>
          ))}
        </div>
        <input value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Custom Amount" inputMode="decimal" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
      </div>
      {message ? <p className="text-sm text-danger">{message}</p> : null}
      <Button type="button" disabled={pending || rating < 1} onClick={() => void submit()}>{pending ? "Saving…" : "Submit review"}</Button>
    </section>
  );
}
