"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cvPaymentLabel, cvStatusLabel } from "@/lib/cv/catalog";
import type { CvRequest } from "@/lib/cv/store";

export function MyCvRequests() {
  const [requests, setRequests] = useState<CvRequest[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/cv/requests").then(async (response) => {
      const body = (await response.json()) as { requests?: CvRequest[]; message?: string };
      if (!response.ok) throw new Error(body.message || "Your CV requests could not be loaded.");
      setRequests(body.requests ?? []);
    }).catch((reason: Error) => setError(reason.message));
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error} <Link href="/login?next=/uk-cv-assistant/requests" className="font-semibold text-primary">Sign in</Link></p>;
  if (!requests) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-4 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">My CV Requests</h1>
      {requests.length === 0 ? <p className="text-sm text-muted">No CV request yet.</p> : requests.map((item) => (
        <article key={item.id} className="rounded-2xl border border-border bg-surface p-4">
          <p className="font-semibold">{item.jobTitle}</p>
          <p className="mt-1 text-sm text-muted">Request ID: {item.reference}</p>
          <p className="mt-1 text-sm text-muted">Submission Date: {new Date(item.createdAt).toLocaleDateString("en-GB")}</p>
          <p className="mt-1 text-sm text-muted">Payment Status: {cvPaymentLabel(item.paymentStatus)}</p>
          <p className="mt-1 text-sm text-muted">Current Status: {cvStatusLabel(item.status)}</p>
          <p className="mt-1 text-sm text-muted">Last Updated: {new Date(item.updatedAt).toLocaleString("en-GB")}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href={`/uk-cv-assistant/requests/${item.id}`} className="text-sm font-semibold text-primary">View request</Link>
            {item.paymentStatus !== "paid" && item.status !== "cancelled" ? <Link href={`/uk-cv-assistant/pay/${item.id}`} className="text-sm font-semibold text-primary">Complete payment</Link> : null}
          </div>
        </article>
      ))}
      <Link href="/uk-cv-assistant" className="text-sm font-semibold text-primary">Submit another request</Link>
    </div>
  );
}
