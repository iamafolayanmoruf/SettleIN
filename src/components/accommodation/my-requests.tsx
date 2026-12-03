"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { statusLabels } from "@/lib/accommodation/options";
import type { AccommodationRequest } from "@/lib/accommodation/types";

export function MyAccommodationRequests() {
  const [requests, setRequests] = useState<AccommodationRequest[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/accommodation/requests")
      .then(async (response) => {
        const body = (await response.json()) as { requests?: AccommodationRequest[]; message?: string };
        if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
        setRequests(body.requests ?? []);
      })
      .catch((reason: Error) => setError(reason.message));
  }, []);

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!requests) return <p className="text-sm text-muted">Loading your requests…</p>;
  if (requests.length === 0) {
    return (
      <div className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm leading-6 text-muted">You have not sent an accommodation request yet.</p>
        <Link href="/accommodation" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Find accommodation
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-3">
      {requests.map((request) => (
        <li key={request.id} className="rounded-[1.5rem] border border-border bg-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-primary">{request.id}</p>
              <h2 className="mt-1 text-lg font-semibold">{request.city}{request.area ? ` · ${request.area}` : ""}{request.postcodeDistrict ? ` · ${request.postcodeDistrict}` : ""}</h2>
              <p className="mt-1 text-sm text-muted">{request.accommodationType} · {request.budget} · Roommate {request.roommate === "yes" ? "yes" : "no"}</p>
            </div>
            <span className="rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-primary">{statusLabels[request.status]}</span>
          </div>
          <p className="mt-3 text-sm text-muted">Submitted {formatWhen(request.createdAt)}{request.partnerName ? ` · ${request.partnerName}` : ""}</p>
        </li>
      ))}
    </ul>
  );
}

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" }).format(date);
}
