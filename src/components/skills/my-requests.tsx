"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { skillsStatusLabel } from "@/lib/skills/catalog";
import type { ServiceRequest } from "@/lib/requests/shared";

export function MySkillsRequests() {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/skills/requests").then(async (response) => {
      const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
      if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
      setRequests(body.requests ?? []);
    }).catch((reason: Error) => setError(reason.message));
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error} <Link href="/login?next=/skills-development/requests" className="font-semibold text-primary">Sign in</Link></p>;
  if (!requests) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-4 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">My Skills Development Requests</h1>
      {requests.length === 0 ? <p className="text-sm text-muted">No Skills Development request yet.</p> : requests.map((item) => (
        <article key={item.id} className="rounded-2xl border border-border bg-surface p-4">
          <p className="font-semibold">{item.details.skill || item.summary}</p>
          <p className="mt-1 text-sm text-muted">{item.details.reference} · {skillsStatusLabel(item.status)}</p>
          <Link href={`/skills-development/requests/${item.id}`} className="mt-3 inline-flex text-sm font-semibold text-primary">{item.details.report ? "Read report" : "View request"}</Link>
        </article>
      ))}
      <Link href="/skills-development" className="text-sm font-semibold text-primary">Submit another request</Link>
    </div>
  );
}
