"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import { currentAccount } from "@/lib/auth/client";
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
  assignmentPending?: boolean;
  assignedByAdmin?: boolean;
  reference?: string;
  airport?: string;
  city?: string;
  arrivalDate?: string;
  arrivalTime?: string;
  vehicle?: string;
  miles?: string;
  farePence?: string;
  paymentStatus?: string;
  airline?: string;
  flightNumber?: string;
  country?: string;
  address?: string;
  postcode?: string;
  passengers?: string;
  luggage?: string;
  expiresAt?: string;
  pickup?: TripStop | null;
  dropoff?: TripStop | null;
};

type Fix = { latitude: number; longitude: number; speed: number | null; accuracy: number | null; heading: number | null };
type Tab = "new" | "assigned" | "past";

const pastStatuses = new Set(["completed", "cancelled", "closed"]);

function statusLabel(status: string) {
  if (status === "pending_driver") return "New request";
  if (status === "assignment_pending") return "Assigned by Admin";
  if (status === "driver_assigned") return "Driver assigned";
  if (status === "preparing") return "Preparing for pickup";
  if (status === "en_route") return "Trip Started";
  if (status === "picked_up") return "Passenger picked up";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return status.replaceAll("_", " ");
}

function statusTone(status: string) {
  if (status === "completed") return "bg-emerald-100 text-emerald-950";
  if (status === "cancelled" || status === "closed") return "bg-rose-100 text-rose-950";
  if (status === "en_route" || status === "picked_up") return "bg-sky-100 text-sky-950";
  if (status === "assignment_pending" || status === "pending_driver") return "bg-amber-100 text-amber-950";
  return "bg-lavender text-primary";
}

function rideLabel(status: string) {
  if (status === "en_route") return "Trip Started. Location tracking is on for this airport pickup.";
  if (status === "picked_up") return "You marked this ride as completed. Waiting for the member to confirm.";
  if (status === "completed") return "This trip is completed. Location tracking has stopped.";
  return "";
}

function money(pence?: string) {
  const value = Number(pence);
  return Number.isFinite(value) && value > 0 ? `£${(value / 100).toFixed(2)}` : "—";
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
        heading: position.coords.heading,
      }),
      () => reject(new Error("denied")),
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 12_000 },
    );
  });
}

function tabFor(job: Job): Tab {
  if (pastStatuses.has(job.status) && job.mine && !job.assignmentPending) return "past";
  if (job.mine && !job.assignmentPending) return "assigned";
  return "new";
}

export function DriverJobs({ embedded = false }: { embedded?: boolean }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const [acceptNotice, setAcceptNotice] = useState("");
  const [locationJob, setLocationJob] = useState("");
  const [completeJob, setCompleteJob] = useState("");
  const [navJob, setNavJob] = useState("");
  const [verified, setVerified] = useState(false);
  const [driverName, setDriverName] = useState("");
  const [tab, setTab] = useState<Tab>("new");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("date");
  const [openId, setOpenId] = useState("");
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
    void currentAccount().then((account) => {
      setVerified(account?.partnerVerified === true);
      setDriverName([account?.firstName, account?.lastName].filter(Boolean).join(" "));
    });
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
      if (now - lastSent < 8_000) return;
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
          heading: position.coords.heading,
        }),
      });
    }, () => undefined, { enableHighAccuracy: true, maximumAge: 15_000 });
  }

  async function act(id: string, action: string, fallback: string) {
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
      setMessage(body?.message || fallback);
      await load();
      return false;
    }
    await load();
    return true;
  }

  async function accept(id: string) {
    const ok = await act(id, "accept", "This booking has already been accepted by another driver.");
    if (ok) {
      setAcceptNotice(id);
      setTab("assigned");
    }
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
    setMessage("Trip Started Successfully. Safe journey!");
    setNavJob(id);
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
    setNavJob("");
    setMessage("Trip completed. Location tracking has stopped.");
    await load();
  }

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const rows = jobs.filter((job) => {
      if (tabFor(job) !== tab) return false;
      if (!needle) return true;
      return `${job.reference || ""} ${job.airport || ""} ${job.city || ""} ${job.vehicle || ""} ${job.status} ${job.passenger || ""} ${job.title}`.toLowerCase().includes(needle);
    });
    rows.sort((a, b) => {
      if (sort === "status") return a.status.localeCompare(b.status);
      if (sort === "airport") return (a.airport || a.title).localeCompare(b.airport || b.title);
      return `${a.arrivalDate || ""} ${a.arrivalTime || ""} ${a.when}`.localeCompare(`${b.arrivalDate || ""} ${b.arrivalTime || ""} ${b.when}`);
    });
    return rows;
  }, [jobs, query, sort, tab]);

  const selected = jobs.find((job) => job.id === openId) ?? null;
  const counts = {
    new: jobs.filter((job) => tabFor(job) === "new").length,
    assigned: jobs.filter((job) => tabFor(job) === "assigned").length,
    past: jobs.filter((job) => tabFor(job) === "past").length,
  };

  return (
    <div className="grid gap-5">
      {embedded ? null : (
        <header>
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">Booking Requests</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Open a card to see the booking. New paid airport pickups reach every online driver, and the first driver to accept takes the ride.</p>
        </header>
      )}
      {driverName ? <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{driverName}{verified ? <VerifiedPartnerBadge /> : null}</p> : null}
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Booking requests">
        {([["new", "New Requests"], ["assigned", "Assigned"], ["past", "Past Requests"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${tab === id ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>
            {label} · {counts[id]}
          </button>
        ))}
      </div>
      <div className="grid gap-3 min-[768px]:grid-cols-[minmax(0,1fr)_12rem]">
        <input value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search booking requests" placeholder="Search reference, airport, city, or status" className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
        <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort booking requests" className="min-h-12 rounded-2xl border border-border bg-surface px-4 text-sm">
          <option value="date">Sort by date</option>
          <option value="status">Sort by status</option>
          <option value="airport">Sort by airport</option>
        </select>
      </div>
      {visible.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface px-5 py-10 text-center text-sm text-muted">{tab === "new" ? "No new requests right now." : tab === "assigned" ? "No assigned bookings right now." : "No past requests yet."}</p>
      ) : (
        <ul className="grid grid-cols-1 items-stretch gap-4 min-[768px]:grid-cols-2 min-[992px]:grid-cols-3 min-[1200px]:grid-cols-4">
          {visible.map((job) => (
            <li key={job.id} id={`trip-${job.id}`} className="flex h-full flex-col rounded-2xl border border-border bg-surface p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{job.reference || job.title}</p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone(job.status)}`}>{statusLabel(job.status)}</span>
              </div>
              {job.assignedByAdmin || job.assignmentPending ? <p className="mt-2 text-xs font-semibold text-primary">⭐ Assigned by Admin</p> : null}
              <dl className="mt-3 grid gap-1 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-muted">Full Name</dt><dd className="text-right font-medium">{job.passenger || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Country Travelling From</dt><dd className="text-right font-medium">{job.country || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Airport</dt><dd className="text-right font-medium">{job.airport || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Destination</dt><dd className="text-right font-medium">{job.address || job.city || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Destination City</dt><dd className="text-right font-medium">{job.city || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Pickup Date</dt><dd className="text-right font-medium">{job.arrivalDate || job.when || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Pickup Time</dt><dd className="text-right font-medium">{job.arrivalTime || "—"}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Vehicle Category</dt><dd className="text-right font-medium">{job.vehicle || job.title}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-muted">Booking Status</dt><dd className="text-right font-medium">{statusLabel(job.status)}</dd></div>
              </dl>
              <button type="button" onClick={() => setOpenId(job.id)} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">View Details</button>
            </li>
          ))}
        </ul>
      )}

      {selected ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" role="presentation" onClick={() => setOpenId("")}>
          <aside role="dialog" aria-modal="true" aria-labelledby="booking-detail-title" className="flex h-full w-full max-w-xl flex-col overflow-y-auto bg-surface shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-primary">{selected.reference || selected.title}</p>
                <h2 id="booking-detail-title" className="text-xl font-semibold">Booking details</h2>
              </div>
              <button type="button" className="min-h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setOpenId("")}>Close</button>
            </div>
            <div className="grid gap-5 px-5 py-5">
              {selected.kind === "pickup" && selected.mine && !selected.assignmentPending && (selected.status === "driver_assigned" || selected.status === "preparing" || selected.status === "en_route") ? (
                <div className="sticky top-0 z-10 -mx-5 -mt-5 border-b border-border bg-surface px-5 py-3">
                  {selected.status === "en_route" ? (
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setNavJob(selected.id)}>Open navigation</button>
                      <button type="button" disabled={pending === selected.id} onClick={() => setCompleteJob(selected.id)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Complete Trip</button>
                    </div>
                  ) : (
                    <button type="button" disabled={pending === selected.id} onClick={() => void startTrip(selected.id)} className="min-h-11 w-full rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">Start Trip</button>
                  )}
                </div>
              ) : null}
              {selected.assignedByAdmin || selected.assignmentPending ? <p className="text-sm font-semibold text-primary">⭐ Assigned by Admin</p> : null}
              <DetailGroup title="Customer Information" rows={[
                ["Full Name", selected.passenger || "—"],
                ["Phone Number", selected.mine && !selected.assignmentPending ? selected.phone || "—" : "Shown after you accept"],
                ["Country Travelling From", selected.country || "—"],
              ]} />
              <DetailGroup title="Journey Details" rows={[
                ["Airport", selected.airport || "—"],
                ["Destination Address", selected.address || "—"],
                ["Postcode", selected.postcode || "—"],
                ["Pickup Date", selected.arrivalDate || selected.when || "—"],
                ["Pickup Time", selected.arrivalTime || "—"],
              ]} />
              <DetailGroup title="Vehicle" rows={[["Vehicle Category", selected.vehicle || selected.title]]} />
              <DetailGroup title="Payment" rows={[
                ["Payment Status", selected.paymentStatus || (selected.farePence ? "Paid" : "—")],
                ["Total Paid", money(selected.farePence)],
              ]} />
              {rideLabel(selected.status) ? <p className="text-sm font-semibold">{rideLabel(selected.status)}</p> : null}
              {selected.phone && selected.mine && !selected.assignmentPending ? <a href={`tel:${selected.phone}`} className="text-sm font-semibold text-primary">Call {selected.phone}</a> : null}
              <div className="flex flex-wrap gap-2">
                {!selected.mine || selected.assignmentPending ? (
                  <button type="button" disabled={pending === selected.id} onClick={() => void accept(selected.id)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{selected.assignmentPending ? "Accept Booking" : "Accept Booking"}</button>
                ) : null}
                {!selected.mine && selected.kind === "pickup" ? <button type="button" disabled={pending === selected.id} onClick={() => void act(selected.id, "ignore", "That request could not be ignored.")} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">Ignore</button> : null}
                {selected.assignmentPending ? <button type="button" disabled={pending === selected.id} onClick={() => void act(selected.id, "decline", "This assignment could not be declined.")} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">Decline</button> : null}
                {selected.kind === "pickup" && selected.mine && !selected.assignmentPending && (selected.status === "driver_assigned" || selected.status === "preparing") ? (
                  <>
                    {selected.status === "driver_assigned" ? <button type="button" disabled={pending === selected.id} onClick={() => void act(selected.id, "prepare", "Preparation could not be started.")} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">Mark Arrived</button> : null}
                    <button type="button" disabled={pending === selected.id} onClick={() => void act(selected.id, "cancel", "This booking could not be cancelled.")} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">Cancel assignment</button>
                  </>
                ) : null}
                {selected.kind !== "pickup" && selected.kind !== "removals" && selected.mine && selected.status !== "completed" ? <button type="button" disabled={pending === selected.id} onClick={() => void completeTrip(selected.id)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Complete Trip</button> : null}
              </div>
              {selected.kind === "pickup" && selected.status === "en_route" && navJob !== selected.id ? <DriverTripNav jobId={selected.id} pickup={asTripStop(selected.pickup, "Airport pickup")} dropoff={asTripStop(selected.dropoff, "Drop-off")} /> : null}
              {selected.mine && !selected.assignmentPending && !pastStatuses.has(selected.status) ? <RideChat jobId={selected.id} /> : null}
            </div>
          </aside>
        </div>
      ) : null}

      {acceptNotice ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-xl font-semibold">Important Before You Travel</h2>
            <p className="text-sm leading-6">Before travelling to pick up the customer, you must open the SettlingIn Driver App and tap Start Trip. Starting the trip enables secure location tracking so our Operations Team can monitor your progress and verify that the airport pickup has been completed successfully.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setAcceptNotice("")}>Start Trip Later</button>
              <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => { const id = acceptNotice; setAcceptNotice(""); setOpenId(id); }}>Go to Start Trip</button>
            </div>
          </div>
        </div>
      ) : null}

      {locationJob ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-xl font-semibold">Location Access Required</h2>
            <p className="text-sm leading-6">Live location is required while completing airport pickup bookings. Please enable location services to begin your trip.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void startTrip(locationJob)}>Enable Location</button>
              <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setLocationJob("")}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}

      {navJob ? (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-[#f4f7fb] px-4 py-4">
          <div className="mx-auto grid max-w-3xl gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">Trip Started</p>
                <h2 className="text-2xl font-semibold">SettlingIn navigation</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="min-h-11 rounded-full border border-border bg-surface px-4 text-sm font-semibold" onClick={() => setNavJob("")}>Back to booking</button>
                <button type="button" className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => setCompleteJob(navJob)}>Complete Trip</button>
              </div>
            </div>
            {message ? <p className="text-sm font-semibold">{message}</p> : null}
            <DriverTripNav
              jobId={navJob}
              pickup={asTripStop(jobs.find((job) => job.id === navJob)?.pickup, "Airport pickup")}
              dropoff={asTripStop(jobs.find((job) => job.id === navJob)?.dropoff, "Drop-off")}
            />
          </div>
        </div>
      ) : null}

      {completeJob ? (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 px-5">
          <div className="grid max-w-lg gap-4 rounded-2xl bg-surface p-6 shadow-lg">
            <h2 className="text-xl font-semibold">Complete this trip?</h2>
            <p className="text-sm leading-6">Complete Trip stops GPS tracking, saves the journey, and asks the customer to rate the ride.</p>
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

function DetailGroup({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-3 grid gap-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
