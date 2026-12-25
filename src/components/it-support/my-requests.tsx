"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { itSupportStatusLabel } from "@/lib/it-support/catalog";
import type { ItSupportRequest } from "@/lib/it-support/store";

export function MyItSupportRequests() {
  const [requests, setRequests] = useState<ItSupportRequest[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/it-support/requests").then(async (response) => {
      const body = (await response.json()) as { requests?: ItSupportRequest[]; message?: string };
      if (!response.ok) {
        setError(body.message || "Your requests could not be loaded.");
        return;
      }
      setRequests(body.requests ?? []);
    });
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error} <Link href="/login?next=/remote-it-support/requests" className="font-semibold text-primary">Sign in</Link></p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">My Remote IT Support Requests</h1>
      <p className="text-sm leading-6 text-muted">Track progress, technician details, receipts, guides, notes, appointments, and previous support history.</p>
      {requests.length === 0 ? <p className="text-sm text-muted">You have not submitted a Remote IT Support request yet.</p> : null}
      <ul className="grid gap-3">
        {requests.map((item) => (
          <li key={item.id} className="grid gap-2 rounded-[1.5rem] border border-border bg-surface p-5">
            <p className="font-semibold">{item.reference}</p>
            <p className="text-sm text-muted">{item.deviceType} · {itSupportStatusLabel(item.status)}</p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/remote-it-support/requests/${item.id}`} className="text-sm font-semibold text-primary">View request</Link>
              {item.paymentStatus !== "paid" ? <Link href={`/remote-it-support/pay/${item.id}`} className="text-sm font-semibold text-primary">Complete payment</Link> : null}
            </div>
          </li>
        ))}
      </ul>
      <Link href="/remote-it-support" className="text-sm font-semibold text-primary">Request Remote Support</Link>
    </div>
  );
}
