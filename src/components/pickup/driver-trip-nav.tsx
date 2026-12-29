"use client";

import { useEffect, useMemo, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { type TripStop } from "@/lib/pickup/navigation";
import { GoogleTripMap, type TripMarker } from "./google-trip-map";

type Point = { lat: number; lng: number };
type TripRoute = {
  pickup: TripStop;
  dropoff: TripStop;
  user: Point | null;
  miles: number;
  minutes: number;
  path: Point[];
  next: "pickup" | "dropoff";
  instruction: string;
  remainingMiles: number;
  remainingMinutes: number;
  etaAt?: string;
};

function etaLabel(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });
}

export function DriverTripNav({ jobId, pickup, dropoff }: { jobId: string; pickup: TripStop | null; dropoff: TripStop | null }) {
  const [here, setHere] = useState<Point | null>(null);
  const [route, setRoute] = useState<TripRoute | null>(null);
  const [message, setMessage] = useState("");
  const pickupStop = pickup ?? { label: "Airport pickup", lat: null, lng: null };
  const dropoffStop = dropoff ?? { label: "Drop-off", lat: null, lng: null };
  const hereKey = here ? `${here.lat.toFixed(3)},${here.lng.toFixed(3)}` : "";

  useEffect(() => {
    if (!navigator.geolocation) return;
    let lastSent = 0;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        const next = { lat: position.coords.latitude, lng: position.coords.longitude };
        setHere(next);
        const now = Date.now();
        if (now - lastSent < 10000) return;
        lastSent = now;
        void fetch("/api/partner/trip-location", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: jobId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            speed: position.coords.speed,
            accuracy: position.coords.accuracy,
            heading: position.coords.heading,
          }),
        });
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [jobId]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ id: jobId });
    if (hereKey) {
      const [lat, lng] = hereKey.split(",");
      params.set("lat", lat);
      params.set("lng", lng);
    }
    void fetch(`/api/partner/trip-route?${params}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as (TripRoute & { message?: string }) | null;
        if (cancelled) return;
        if (!response.ok || !body?.path) {
          setMessage(body?.message || "The driving route could not be loaded.");
          return;
        }
        setMessage("");
        setRoute(body);
      })
      .catch(() => {
        if (!cancelled) setMessage("The driving route could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [jobId, hereKey]);

  const markers = useMemo(() => {
    const pins: TripMarker[] = [];
    if (here) pins.push({ point: here, kind: "driver", label: "Driver" });
    if (pickupStop.lat != null && pickupStop.lng != null) pins.push({ point: { lat: pickupStop.lat, lng: pickupStop.lng }, kind: "pickup", label: "Pickup" });
    if (dropoffStop.lat != null && dropoffStop.lng != null) pins.push({ point: { lat: dropoffStop.lat, lng: dropoffStop.lng }, kind: "dropoff", label: "Destination" });
    return pins;
  }, [here, pickupStop.lat, pickupStop.lng, dropoffStop.lat, dropoffStop.lng]);

  return (
    <section className="settle-drive overflow-hidden rounded-[1.5rem] border border-[#d5e4f2] bg-white shadow-[0_18px_40px_-28px_rgba(16,35,58,0.45)]">
      <div className="flex flex-wrap items-end justify-between gap-3 bg-[#10233a] px-4 py-4 text-white">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ec2ff]">SettlingIn navigation</p>
          <h4 className="mt-1 text-lg font-semibold">Live trip map</h4>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#c5d5e6]">{route?.instruction || `Pickup at ${pickupStop.label}. Destination at ${dropoffStop.address || dropoffStop.label}.`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#fbbf24]">You</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#9ec2ff]">Pickup</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">Destination</span>
        </div>
      </div>
      <GoogleTripMap path={route?.path ?? []} markers={markers} className="h-72 md:h-[26rem]" />
      <div className="grid gap-3 px-4 py-4">
        {route ? (
          <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Next stop</span>
              <span className="font-semibold">{route.next === "dropoff" ? "Destination" : "Pickup"}</span>
            </p>
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">ETA</span>
              <span className="font-semibold">{etaLabel(route.etaAt)}</span>
            </p>
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Remaining time</span>
              <span className="font-semibold">{formatMinutes(route.remainingMinutes)}</span>
            </p>
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Remaining distance</span>
              <span className="font-semibold">{formatMiles(route.remainingMiles)}</span>
            </p>
          </div>
        ) : null}
        {message ? <p className="text-sm text-muted">{message}</p> : null}
        <p className="text-sm text-muted">Follow this SettlingIn map to the pickup and then the destination. Live traffic is shown when the map provider supports it.</p>
      </div>
    </section>
  );
}
