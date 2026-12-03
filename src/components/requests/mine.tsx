"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { continueHref, type ServiceKind, type ServiceRequest } from "@/lib/requests/shared";

export function MyServiceRequests({ kind }: { kind?: ServiceKind }) {
  const [requests, setRequests] = useState<ServiceRequest[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/requests")
      .then(async (response) => {
        const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
        if (!response.ok) throw new Error(body.message || "Your requests could not be loaded.");
        setRequests(body.requests ?? []);
      })
      .catch((reason: Error) => setError(reason.message));
  }, []);

  const visible = (requests ?? []).filter((item) => !kind || item.kind === kind);
  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!requests) return <p className="text-sm text-muted">Loading your requests…</p>;
  if (visible.length === 0) return null;

  return (
    <section className="grid gap-3">
      <h2 className="text-xl font-semibold">Requests and replies</h2>
      <ul className="grid gap-3">
        {visible.map((item) => (
          <li key={item.id} className="rounded-[1.5rem] border border-border bg-surface p-5">
            <p className="text-sm font-semibold text-primary">{item.title}</p>
            <p className="mt-1 text-sm text-muted">{item.summary}</p>
            {item.adminReply ? (
              <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-950">
                <p className="font-semibold">SettlingIN replied</p>
                <p className="mt-1">{item.adminReply}</p>
                <Link href={continueHref(item.kind)} className="mt-3 inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Continue</Link>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">Waiting for a reply from SettlingIN.</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
