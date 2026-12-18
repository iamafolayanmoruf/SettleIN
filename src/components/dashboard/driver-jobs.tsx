"use client";

import { useEffect, useState } from "react";
import { RideChat } from "@/components/pickup/ride-chat";

type Job = {
  id: string;
  kind: string;
  title: string;
  summary: string;
  when: string;
  passenger: string;
  phone: string;
  status: string;
  mine: boolean;
};

export function DriverJobs() {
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
    const timer = window.setInterval(() => void load(), 8000);
    return () => window.clearInterval(timer);
  }, []);

  async function accept(id: string) {
    setPending(id);
    setMessage("");
    const response = await fetch("/api/partner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    if (!response.ok) {
      setMessage(body?.message || "That request could not be accepted.");
      return;
    }
    setMessage("You accepted the request. The member has been notified.");
    await load();
  }

  const open = jobs.filter((job) => !job.mine);
  const mine = jobs.filter((job) => job.mine);

  return (
    <div className="grid gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Booking requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Airport pickups and driving requests appear here. Any approved driver can accept one. The member is notified as soon as you do.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Open requests</h2>
        {open.length === 0 ? <p className="rounded-[1.35rem] border border-border bg-surface px-5 py-8 text-sm text-muted">No open driving requests right now.</p> : open.map((job) => (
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
              {job.phone ? <a href={`tel:${job.phone}`} className="mt-2 inline-flex text-sm font-semibold text-primary">Call {job.phone}</a> : null}
            </div>
            <RideChat jobId={job.id} />
          </article>
        ))}
      </section>
    </div>
  );
}
