"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cleaningStatusLabel, durationLabel } from "@/lib/cleaning/catalog";
import type { CleaningBooking } from "@/lib/cleaning/store";

export function CleanerJobs() {
  const [jobs, setJobs] = useState<CleaningBooking[]>([]);
  const [message, setMessage] = useState("");
  const [rate, setRate] = useState("");
  const [notes, setNotes] = useState("");

  async function load() {
    const response = await fetch("/api/cleaning/jobs");
    const body = (await response.json()) as { jobs?: CleaningBooking[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Jobs could not be loaded.");
      return;
    }
    setJobs(body.jobs ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(id: string, action: string) {
    const response = await fetch("/api/cleaning/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, notes }),
    });
    const body = (await response.json()) as { message?: string };
    setMessage(body.message || (response.ok ? "Job updated." : "The job could not be updated."));
    if (response.ok) void load();
  }

  async function saveRate() {
    const response = await fetch("/api/cleaning/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rate", hourlyPounds: rate }),
    });
    const body = (await response.json()) as { message?: string };
    setMessage(body.message || "The rate could not be saved.");
  }

  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Cleaning jobs</h1>
      <p className="text-sm leading-6 text-muted">Customer details appear after payment is confirmed. Accept the job, confirm arrival, then mark it started and completed.</p>
      <div className="flex flex-wrap gap-2">
        <input value={rate} onChange={(event) => setRate(event.target.value)} placeholder="Hourly rate in pounds" className="min-h-11 rounded-xl border border-border px-3" />
        <Button type="button" variant="secondary" onClick={() => void saveRate()}>Save hourly rate</Button>
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      {jobs.length === 0 ? <p className="text-sm text-muted">No paid cleaning jobs yet.</p> : null}
      {jobs.map((job) => (
        <article key={job.id} className="grid gap-2 rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
          <h2 className="font-semibold">{job.reference}</h2>
          <p>{cleaningStatusLabel(job.status)}</p>
          <p>{job.fullName} · {job.phone} · {job.email}</p>
          <p>{job.address}</p>
          <p>{job.cleaningType} · {durationLabel(job.durationHours)} · {job.preferredDate} {job.preferredTime}</p>
          <p>{job.propertyType} · {job.bedrooms} bedrooms · {job.bathrooms} bathrooms</p>
          <p>{job.instructions || "No special instructions."}</p>
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Completion notes" className="rounded-xl border border-border px-3 py-2" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void act(job.id, "accept")}>Accept job</Button>
            <Button type="button" variant="secondary" onClick={() => void act(job.id, "arrive")}>Confirm arrival</Button>
            <Button type="button" variant="secondary" onClick={() => void act(job.id, "start")}>Mark started</Button>
            <Button type="button" onClick={() => void act(job.id, "complete")}>Mark completed</Button>
          </div>
        </article>
      ))}
    </div>
  );
}
