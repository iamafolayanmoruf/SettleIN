"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SkillsReportView } from "@/components/skills/report-view";
import { skillsStatusLabel } from "@/lib/skills/catalog";
import type { ServiceRequest } from "@/lib/requests/shared";

export function SkillsRequestDetail({ id }: { id: string }) {
  const [request, setRequest] = useState<ServiceRequest | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/skills/requests").then(async (response) => {
      const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
      if (!response.ok) throw new Error(body.message || "This request could not be loaded.");
      const found = (body.requests ?? []).find((item) => item.id === id) ?? null;
      if (!found) throw new Error("This request could not be found.");
      setRequest(found);
    }).catch((reason: Error) => setError(reason.message));
  }, [id]);

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-12 md:px-8">
      <Link href="/skills-development/requests" className="text-sm font-semibold text-primary print:hidden">My Skills Development Requests</Link>
      <section className="grid gap-2 print:hidden">
        <h1 className="text-2xl font-semibold">{request.details.skill}</h1>
        <p className="text-sm text-muted">{request.details.reference} · {skillsStatusLabel(request.status)}</p>
        <p className="text-sm leading-6">{request.details.profession} · {request.details.experienceCountry} · {request.details.goal}</p>
        {request.messages.length ? (
          <ul className="mt-3 grid gap-2">
            {request.messages.map((message) => <li key={message.id} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm"><span className="font-semibold">{message.name || (message.role === "admin" ? "SettlingIN" : "You")}</span> · {message.body}</li>)}
          </ul>
        ) : null}
      </section>
      <SkillsReportView reference={request.details.reference || ""} skill={request.details.skill || ""} reportValue={request.details.report || ""} resourcesValue={request.details.resources || ""} />
    </div>
  );
}
