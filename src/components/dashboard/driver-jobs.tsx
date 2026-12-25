"use client";

import { useEffect, useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { RideChat } from "@/components/pickup/ride-chat";

export function isRidePartner(account: AccountProfile) {
  const role = account.partnerRole.toLowerCase();
  return account.verificationStatus === "approved" && (role.includes("driver") || role.includes("pickup") || ["airport_driver", "driving_instructor"].includes(role));
}

type Job = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  when: string;
  passenger: string;
  phone: string;
  email?: string;
  status: string;
  mine: boolean;
};

function rideLabel(status: string) {
  if (status === "en_route") return "Ride started. The member can see that the ride has started.";
  if (status === "picked_up") return "You marked this ride as completed. Waiting for the member to confirm.";
  if (status === "completed") return "The member confirmed this ride. The fare is pending until the Support Team confirms it.";
  return "";
}

export function DriverJobs({ embedded = false }: { embedded?: boolean }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");

  async function load() {
    const response = await fetch("/api/partner/jobs");
    const body = (await response.json().catch(() => null)) as { jobs?: Job[]; message?: string } | null;
    if (!response.ok) {
      setMessage(body?.message || "Requests could not be loaded.");
      return;
    }
    setJobs(body?.jobs ?? []);
  }

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => window.clearInterval(timer);
  }, []);

  async function accept(id: string, action = "accept") {
    setPending(id);
    setMessage("");
    const response = await fetch("/api/partner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    if (!response.ok) {
      setMessage(body?.message || (action === "start" ? "That ride could not be started." : action === "deliver" ? "That trip could not be marked as completed." : "Another driver accepted this request."));
      await load();
      return;
    }
    setMessage(action === "start" ? "Ride started. The member can see that the ride has started." : action === "deliver" ? "Ride marked as completed. The Support Team has been notified, and the member needs to confirm." : "You accepted the request. It has left every other driver's list, and the member has been notified.");
    await load();
  }

  const open = jobs.filter((job) => !job.mine);
  const mine = jobs.filter((job) => job.mine);

  return (
    <div className="grid gap-6">
      {embedded ? null : (
        <header>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">Ride requests</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Airport pickups and driving requests go to every driver at the same time. The first driver to accept takes the ride, and it leaves every other dashboard.</p>
        </header>
      )}
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Open requests</h2>
        {open.length === 0 ? <p className="rounded-[1.35rem] border border-border bg-surface px-5 py-8 text-sm text-muted">No open rides right now. A new request shows up here for every driver until someone accepts it.</p> : open.map((job) => (
          <article key={job.id} className="rounded-[1.35rem] border border-border bg-surface p-5">
            <p className="text-xs font-semibold text-primary">{job.title}</p>
            <h3 className="mt-1 text-lg font-semibold">{job.passenger || "Member"}</h3>
            <p className="mt-1 text-sm text-muted">{job.summary}</p>
            {job.when ? <p className="mt-1 text-sm">{job.when}</p> : null}
            <button type="button" disabled={pending === job.id} onClick={() => void accept(job.id)} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Accepting…" : "Accept request"}</button>
          </article>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Accepted by you</h2>
        {mine.length === 0 ? <p className="text-sm text-muted">Accepted requests will stay here so you can call and chat.</p> : mine.map((job) => (
          <article key={job.id} className="grid gap-4 rounded-[1.35rem] border border-border bg-surface p-5">
            <div>
              <p className="text-xs font-semibold text-primary">{job.title}</p>
              <h3 className="mt-1 font-semibold">{job.passenger || "Member"}</h3>
              <p className="text-sm text-muted">{job.summary}</p>
              {job.when ? <p className="mt-1 text-sm">{job.when}</p> : null}
              {job.phone ? <a href={`tel:${job.phone}`} className="mt-2 inline-flex text-sm font-semibold text-primary">Call {job.phone}</a> : null}
              {job.kind === "removals" && job.email ? <p className="mt-1 text-sm">{job.email}</p> : null}
              {rideLabel(job.status) ? <p className="mt-3 text-sm font-semibold">{rideLabel(job.status)}</p> : null}
              {job.kind === "pickup" && job.status === "driver_assigned" ? (
                <button type="button" disabled={pending === job.id} onClick={() => void accept(job.id, "start")} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Starting…" : "Start ride"}</button>
              ) : null}
              {job.kind === "pickup" && job.status === "en_route" ? (
                <button type="button" disabled={pending === job.id} onClick={() => void accept(job.id, "deliver")} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Saving…" : "Mark as completed"}</button>
              ) : null}
              {job.kind !== "pickup" && job.kind !== "removals" && job.status !== "completed" ? (
                <button type="button" disabled={pending === job.id} onClick={() => void accept(job.id, "deliver")} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Saving…" : "Mark as delivered"}</button>
              ) : null}
            </div>
            <RideChat jobId={job.id} />
          </article>
        ))}
      </section>
    </div>
  );
}
