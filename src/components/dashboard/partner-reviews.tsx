"use client";

import { useEffect, useMemo, useState } from "react";

type Review = {
  bookingId: string;
  reference: string;
  customerName: string;
  rating: number;
  comment: string;
  reviewedAt: string;
};

export function PartnerReviews() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");

  useEffect(() => {
    void fetch("/api/partner/reviews").then(async (response) => {
      const body = (await response.json().catch(() => null)) as { reviews?: Review[]; message?: string } | null;
      if (!response.ok) {
        setMessage(body?.message || "Reviews could not be loaded.");
        return;
      }
      setReviews(body?.reviews ?? []);
    });
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = reviews.filter((review) => !needle || `${review.customerName} ${review.reference} ${review.comment}`.toLowerCase().includes(needle));
    rows.sort((a, b) => sort === "rating" ? b.rating - a.rating : b.reviewedAt.localeCompare(a.reviewedAt));
    return rows;
  }, [query, reviews, sort]);

  const total = reviews.length;
  const average = total ? reviews.reduce((sum, review) => sum + review.rating, 0) / total : 0;
  const fiveStar = reviews.filter((review) => review.rating === 5).length;

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Reviews</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Customer reviews are read-only. You cannot edit, delete, or reply to a review.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <div className="grid gap-3 min-[768px]:grid-cols-3">
        <Stat label="Overall Rating" value={total ? average.toFixed(1) : "—"} />
        <Stat label="Total Reviews" value={String(total)} />
        <Stat label="Total 5-Star Reviews" value={String(fiveStar)} />
      </div>
      <div className="grid gap-3 min-[768px]:grid-cols-[minmax(0,1fr)_12rem]">
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search reviews" placeholder="Search customer, reference, or comment" className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
        <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort reviews" className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-sm">
          <option value="newest">Newest first</option>
          <option value="rating">Highest rating</option>
        </select>
      </div>
      {visible.length === 0 ? <p className="rounded-2xl border border-border bg-surface px-5 py-10 text-center text-sm text-muted">No reviews yet. Ratings appear after a completed job.</p> : (
        <ul className="grid grid-cols-1 gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {visible.map((review) => (
            <li key={review.bookingId} className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <p className="font-semibold">{review.customerName || "Customer"}</p>
              <p className="mt-1 text-sm font-semibold text-primary">{"★".repeat(review.rating)}{"☆".repeat(Math.max(0, 5 - review.rating))} · {review.rating}/5</p>
              <p className="mt-3 text-sm leading-6">{review.comment || "No comment"}</p>
              <p className="mt-3 text-xs text-muted">{review.reference}</p>
              <p className="text-xs text-muted">{review.reviewedAt ? new Date(review.reviewedAt).toLocaleString("en-GB", { timeZone: "Europe/London" }) : ""}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
    </div>
  );
}
