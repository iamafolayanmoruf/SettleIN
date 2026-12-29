"use client";

import { useEffect, useState } from "react";
import { TripMap } from "@/components/pickup/trip-map";
import { formatPence } from "@/lib/pickup/money";
import type { LiveTrip } from "@/lib/pickup/tracking";

function when(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-GB", { timeZone: "Europe/London" });
}

function speedLabel(speed: number | null) {
  if (speed == null || !Number.isFinite(speed)) return "—";
  return `${Math.round(speed * 2.237)} mph`;
}

function headingLabel(heading: number | null) {
  if (heading == null || !Number.isFinite(heading)) return "—";
  return `${Math.round(heading)}°`;
}

export function LiveTripsDesk() {
  const [tab, setTab] = useState<"live" | "completed">("live");
  const [trips, setTrips] = useState<LiveTrip[]>([]);
  const [openId, setOpenId] = useState("");
  const [history, setHistory] = useState<LiveTrip | null>(null);
  const [message, setMessage] = useState("");

  async function load(next = tab) {
    const response = await fetch(`/api/admin/live-trips?history=${next === "completed" ? "1" : "0"}`);
    const body = (await response.json().catch(() => null)) as { trips?: LiveTrip[]; message?: string } | null;
    if (!response.ok) {
      setMessage(body?.message || "Live trips could not be loaded.");
      return;
    }
    setMessage("");
    setTrips(body?.trips ?? []);
  }

  useEffect(() => {
    void load(tab);
    const timer = window.setInterval(() => void load(tab), 15000);
    return () => window.clearInterval(timer);
  }, [tab]);

  async function openHistory(id: string) {
    const response = await fetch(`/api/admin/live-trips?bookingId=${encodeURIComponent(id)}`);
    const body = (await response.json().catch(() => null)) as { trip?: LiveTrip; message?: string } | null;
    if (!response.ok || !body?.trip) {
      setMessage(body?.message || "The trip history could not be opened.");
      return;
    }
    setOpenId(id);
    setHistory(body.trip);
  }

  async function closeTrip(id: string) {
    const response = await fetch("/api/admin/live-trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "close" }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(response.ok ? "Trip closed. Location tracking has stopped." : body?.message || "The trip could not be closed.");
    await load("live");
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Live Trips</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Administrators can follow a live airport pickup and replay the recorded route after the trip. Tracking starts only after Start Trip and stops when the trip is completed.</p>
      </header>
      <div className="flex gap-2">
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "live" ? "bg-primary text-primary-foreground" : "bg-card"}`} onClick={() => { setTab("live"); setTrips([]); setOpenId(""); setHistory(null); }}>Live Trips</button>
        <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === "completed" ? "bg-primary text-primary-foreground" : "bg-card"}`} onClick={() => { setTab("completed"); setTrips([]); setOpenId(""); setHistory(null); }}>Completed Trips</button>
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      {trips.length === 0 ? <p className="text-sm text-muted">{tab === "live" ? "No airport pickup is live right now." : "No completed trips yet."}</p> : null}
      <div className="grid gap-4">
        {trips.map((trip) => (
          <article key={trip.id} className="grid gap-3 rounded-[1.5rem] border border-border bg-surface p-5 text-sm">
            <div className="grid gap-1 md:grid-cols-2">
              <p><span className="font-semibold">Booking reference:</span> {trip.reference}</p>
              <p><span className="font-semibold">Trip status:</span> {trip.status === "Live" ? "Trip Started" : trip.status}</p>
              <p><span className="font-semibold">Customer:</span> {trip.customer}</p>
              <p><span className="font-semibold">Driver:</span> {trip.driver}</p>
              <p><span className="font-semibold">Pickup:</span> {trip.airport}</p>
              <p><span className="font-semibold">Destination:</span> {trip.destination}</p>
              <p><span className="font-semibold">Trip start:</span> {when(trip.startedAt)}</p>
              <p><span className="font-semibold">Pickup time:</span> {when(trip.pickedUpAt)}</p>
              <p><span className="font-semibold">Last GPS update:</span> {when(trip.lastLocationAt)}</p>
              <p><span className="font-semibold">Current speed:</span> {speedLabel(trip.currentSpeed)}</p>
              <p><span className="font-semibold">GPS points:</span> {trip.points.length}</p>
              <p><span className="font-semibold">Distance travelled:</span> {trip.distanceMiles == null ? "—" : `${trip.distanceMiles.toFixed(1)} miles`}</p>
              {tab === "completed" ? (
                <>
                  <p><span className="font-semibold">Completion time:</span> {when(trip.completedAt)}</p>
                  <p><span className="font-semibold">Trip duration:</span> {trip.durationMinutes ? `${trip.durationMinutes} minutes` : "—"}</p>
                  <p><span className="font-semibold">Total fare:</span> {formatPence(trip.farePence)}</p>
                  <p><span className="font-semibold">Tip amount:</span> {formatPence(trip.tipPence)}</p>
                  <p><span className="font-semibold">Customer rating:</span> {trip.rating ?? "—"}</p>
                  {trip.review ? <p className="md:col-span-2"><span className="font-semibold">Customer review:</span> {trip.review}</p> : null}
                </>
              ) : (
                <p><span className="font-semibold">Trip progress:</span> {trip.pickedUpAt ? "Passenger collected, heading to the destination" : "Driver heading to the pickup"}</p>
              )}
            </div>
            <TripMap points={trip.points} pickup={trip.pickupLocation} destination={trip.destinationLocation} />
            <div className="flex flex-wrap gap-3">
              <button type="button" className="font-semibold text-primary" onClick={() => void openHistory(trip.id)}>{tab === "live" ? "Live route and GPS points" : "Replay route"}</button>
              {tab === "live" ? <button type="button" className="font-semibold text-primary" onClick={() => void closeTrip(trip.id)}>Close trip</button> : null}
            </div>
            {openId === trip.id && history ? (
              <div className="grid gap-3">
                <TripMap points={history.points} pickup={history.pickupLocation} destination={history.destinationLocation} />
                <p className="text-muted">{history.points.length} location records stored for this trip. Start {history.startLocation.latitude?.toFixed(5) ?? "—"}, {history.startLocation.longitude?.toFixed(5) ?? "—"}.</p>
                <ol className="grid max-h-72 gap-2 overflow-y-auto rounded-2xl border border-border p-3">
                  {history.points.map((point, index) => (
                    <li key={`${point.recordedAt}-${index}`}>
                      <span className="font-semibold">{when(point.recordedAt)}</span>
                      {" · "}
                      {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                      {" · "}
                      {speedLabel(point.speed)}
                      {" · "}
                      {headingLabel(point.heading)}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );
}
