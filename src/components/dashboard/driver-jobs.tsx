"use client";

import { useEffect, useRef, useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { RideChat } from "@/components/pickup/ride-chat";
import { DriverTripNav } from "@/components/pickup/driver-trip-nav";
import { asTripStop, type TripStop } from "@/lib/pickup/navigation";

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
  pickup?: TripStop | null;
  dropoff?: TripStop | null;
};

type Fix = { latitude: number; longitude: number; speed: number | null; accuracy: number | null };

function rideLabel(status: string) {
  if (status === "en_route") return "Trip Started. Location tracking is on for this airport pickup.";
  if (status === "picked_up") return "You marked this ride as completed. Waiting for the member to confirm.";
  if (status === "completed") return "This trip is completed. Location tracking has stopped.";
  return "";
}

function readFix(): Promise<Fix> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("denied"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        speed: position.coords.speed,
        accuracy: position.coords.accuracy,
      }),
      () => reject(new Error("denied")),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 12_000 },
    );
  });
}

export function DriverJobs({ embedded = false }: { embedded?: boolean }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const [acceptNotice, setAcceptNotice] = useState("");
  const [locationJob, setLocationJob] = useState("");
  const [completeJob, setCompleteJob] = useState("");
  const watchers = useRef<Record<string, number>>({});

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

  useEffect(() => {
    const active = jobs.filter((job) => job.mine && job.kind === "pickup" && job.status === "en_route");
    for (const job of active) startWatch(job.id);
    for (const id of Object.keys(watchers.current)) {
      if (!active.some((job) => job.id === id)) stopWatch(id);
    }
  }, [jobs]);

  useEffect(() => () => {
    for (const id of Object.keys(watchers.current)) stopWatch(id);
  }, []);

  function stopWatch(id: string) {
    const watch = watchers.current[id];
    if (watch != null) navigator.geolocation.clearWatch(watch);
    delete watchers.current[id];
  }

  function startWatch(id: string) {
    if (watchers.current[id] != null || !navigator.geolocation) return;
    let lastSent = 0;
    watchers.current[id] = navigator.geolocation.watchPosition((position) => {
      const now = Date.now();
      if (now - lastSent < 30_000) return;
      lastSent = now;
      void fetch("/api/partner/trip-location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          speed: position.coords.speed,
          accuracy: position.coords.accuracy,
        }),
      });
    }, () => undefined, { enableHighAccuracy: true, maximumAge: 15_000 });
  }

  async function accept(id: string) {
    setPending(id);
    setMessage("");
    const response = await fetch("/api/partner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "accept" }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    if (!response.ok) {
      setMessage(body?.message || "Another driver accepted this request.");
      await load();
      return;
    }
    setAcceptNotice(id);
    await load();
  }

  async function startTrip(id: string) {
    setPending(id);
    setMessage("");
    let fix: Fix;
    try {
      fix = await readFix();
    } catch {
      setPending("");
      setLocationJob(id);
      return;
    }
    const response = await fetch("/api/partner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "start", ...fix }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    if (!response.ok) {
      setMessage(body?.message || "That trip could not be started.");
      await load();
      return;
    }
    setLocationJob("");
    setMessage("Trip Started. Secure location tracking is on for this airport pickup.");
    startWatch(id);
    await load();
  }

  async function completeTrip(id: string) {
    setPending(id);
    setMessage("");
    let fix: Partial<Fix> = {};
    try {
      fix = await readFix();
    } catch {
      fix = {};
    }
    const response = await fetch("/api/partner/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "deliver", ...fix }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending("");
    setCompleteJob("");
    if (!response.ok) {
      setMessage(body?.message || "That trip could not be completed.");
      await load();
      return;
    }
    stopWatch(id);
    setMessage("Trip completed. Location tracking has stopped.");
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
          <article key={job.id} id={`trip-${job.id}`} className="grid gap-4 rounded-[1.35rem] border border-border bg-surface p-5">
            <div>
              <p className="text-xs font-semibold text-primary">{job.title}</p>
              <h3 className="mt-1 font-semibold">{job.passenger || "Member"}</h3>
              <p className="text-sm text-muted">{job.summary}</p>
              {job.when ? <p className="mt-1 text-sm">{job.when}</p> : null}
              {job.phone ? <a href={`tel:${job.phone}`} className="mt-2 inline-flex text-sm font-semibold text-primary">Call {job.phone}</a> : null}
              {job.kind === "removals" && job.email ? <p className="mt-1 text-sm">{job.email}</p> : null}
              {rideLabel(job.status) ? <p className="mt-3 text-sm font-semibold">{rideLabel(job.status)}</p> : null}
              {job.kind === "pickup" && job.status === "driver_assigned" ? (
                <button type="button" disabled={pending === job.id} onClick={() => void startTrip(job.id)} className="mt-4 min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Starting…" : "Start Trip"}</button>
              ) : null}
              {job.kind === "pickup" && job.status === "en_route" ? (
                <button type="button" disabled={pending === job.id} onClick={() => setCompleteJob(job.id)} className="mt-4 min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60">Complete Trip</button>
              ) : null}
              {job.kind === "pickup" && job.status === "en_route" ? (
                <div className="mt-4">
                  <DriverTripNav jobId={job.id} pickup={asTripStop(job.pickup, "Airport pickup")} dropoff={asTripStop(job.dropoff, "Drop-off")} />
                </div>
              ) : null}
              {job.kind !== "pickup" && job.kind !== "removals" && job.status !== "completed" ? (
                <button type="button" disabled={pending === job.id} onClick={() => void completeTrip(job.id)} className="mt-4 min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{pending === job.id ? "Saving…" : "Mark as delivered"}</button>
              ) : null}
            </div>
            <RideChat jobId={job.id} />
          </article>
        ))}
      </section>

      {acceptNotice ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-[1.5rem] bg-surface p-6">
            <h2 className="text-xl font-semibold">Important Before You Travel</h2>
            <p className="text-sm leading-6">Before travelling to pick up the customer, you must open the SettlingIn Driver App and tap Start Trip. Starting the trip enables secure location tracking so our Operations Team can monitor your progress and verify that the airport pickup has been completed successfully.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setAcceptNotice("")}>Start Trip Later</button>
              <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => { const id = acceptNotice; setAcceptNotice(""); document.getElementById(`trip-${id}`)?.scrollIntoView({ behavior: "smooth" }); }}>Go to Start Trip</button>
            </div>
          </div>
        </div>
      ) : null}

      {locationJob ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-[1.5rem] bg-surface p-6">
            <h2 className="text-xl font-semibold">Location Access Required</h2>
            <p className="text-sm leading-6">Live location is required while completing airport pickup bookings. Please enable location services to begin your trip.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void startTrip(locationJob)}>Enable Location</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setLocationJob("")}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}

      {completeJob ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-[1.5rem] bg-surface p-6">
            <h2 className="text-xl font-semibold">Have you successfully completed this airport transfer?</h2>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void completeTrip(completeJob)}>Complete Trip</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setCompleteJob("")}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
