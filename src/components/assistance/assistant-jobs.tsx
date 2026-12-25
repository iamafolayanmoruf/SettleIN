"use client";

import { useEffect, useState } from "react";
import type { AssistantBooking } from "@/lib/assistance/store";

export function AssistantJobs() {
  const [jobs, setJobs] = useState<AssistantBooking[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/assistance/jobs").then(async (response) => {
      const body = (await response.json()) as { jobs?: AssistantBooking[]; message?: string };
      if (!response.ok) {
        setError(body.message || "Jobs could not be loaded.");
        return;
      }
      setJobs(body.jobs ?? []);
    });
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Personal Assistant jobs</h1>
      <p className="text-sm text-muted">Contact details appear here after the member&apos;s payment has been verified.</p>
      {jobs.length === 0 ? <p className="text-sm text-muted">No paid bookings are assigned to you yet.</p> : null}
      {jobs.map((job) => (
        <article key={job.id} className="grid gap-1 rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
          <p className="font-semibold">{job.reference}</p>
          <p>{job.fullName}</p>
          <p>{job.phone}</p>
          <p>{job.address}, {job.city}</p>
          <p>{job.preferredDate} {job.appointmentTime}</p>
          <p className="leading-6">{job.taskDescription}</p>
        </article>
      ))}
    </div>
  );
}
