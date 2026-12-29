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
  const [skipped, setSkipped] = useState(false);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void fetch(`/api/pickup/review?bookingId=${encodeURIComponent(bookingId)}`).then(async (response) => {
      const body = (await response.json().catch(() => null)) as { review?: { rating: number } | null; skipped?: boolean; completed?: boolean } | null;
      if (body?.review) setDone(true);
      else if (body?.skipped) setSkipped(true);
      else if (response.ok && body?.completed) setOpen(true);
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
    setOpen(false);
    setMessage(body?.message || "Thank you. Your review has been saved.");
  }

  async function cancel() {
    setPending(true);
    const response = await fetch("/api/pickup/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, skip: true }),
    });
    setPending(false);
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { message?: string } | null;
      setMessage(body?.message || "The review could not be skipped.");
      return;
    }
    setSkipped(true);
    setOpen(false);
  }

  if (done) return <p className="rounded-2xl border border-border bg-card px-5 py-4 text-sm font-semibold">Thank you. Your review has been saved.</p>;
  if (skipped) return <p className="rounded-2xl border border-border bg-card px-5 py-4 text-sm font-semibold">You chose not to leave a review for this trip.</p>;
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
      <section role="dialog" aria-modal="true" aria-labelledby="trip-review-title" className="grid max-h-[90dvh] w-full max-w-lg gap-4 overflow-y-auto rounded-2xl bg-surface p-6 shadow-lg">
        <h2 id="trip-review-title" className="text-lg font-semibold">How was your driver?</h2>
        <p className="text-sm leading-6 text-muted">Rate your partner with stars and add a comment if you want. If you do not want to review, you can cancel.</p>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button key={value} type="button" aria-label={`${value} stars`} onClick={() => setRating(value)} className={`text-2xl ${rating >= value ? "text-primary" : "text-muted"}`}>★</button>
          ))}
        </div>
        <label className="grid gap-2 text-sm font-semibold">
          Comment
          <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={4} placeholder="Tell us about your experience with your driver." className="rounded-2xl border border-border bg-background px-4 py-3 font-normal" />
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
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={pending || rating < 1} onClick={() => void submit()}>{pending ? "Saving…" : "Submit review"}</Button>
          <button type="button" disabled={pending} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => void cancel()}>Cancel</button>
        </div>
      </section>
    </div>
  );
}
