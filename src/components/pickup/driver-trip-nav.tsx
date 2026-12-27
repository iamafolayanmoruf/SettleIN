"use client";

import { useEffect, useMemo, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { googleMapsDriveUrl, type TripStop } from "@/lib/pickup/navigation";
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
};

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
        if (now - lastSent < 8000) return;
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
    const user = route?.user ?? (pickupStop.lat != null && pickupStop.lng != null ? { lat: pickupStop.lat, lng: pickupStop.lng } : null);
    if (user) pins.push({ point: user, kind: "user", label: "User" });
    if (pickupStop.lat != null && pickupStop.lng != null) pins.push({ point: { lat: pickupStop.lat, lng: pickupStop.lng }, kind: "pickup", label: "Pickup" });
    if (dropoffStop.lat != null && dropoffStop.lng != null) pins.push({ point: { lat: dropoffStop.lat, lng: dropoffStop.lng }, kind: "dropoff", label: "Drop-off" });
    return pins;
  }, [here, route?.user, pickupStop.lat, pickupStop.lng, dropoffStop.lat, dropoffStop.lng]);

  const pickupUrl = googleMapsDriveUrl({ destination: pickupStop, origin: here });
  const dropoffUrl = googleMapsDriveUrl({ destination: dropoffStop, origin: here });
  const guideUrl = route?.next === "dropoff" ? dropoffUrl : pickupUrl;

  return (
    <section className="settle-drive overflow-hidden rounded-[1.5rem] border border-[#d5e4f2] bg-white shadow-[0_18px_40px_-28px_rgba(16,35,58,0.45)]">
      <div className="flex flex-wrap items-end justify-between gap-3 bg-[#10233a] px-4 py-4 text-white">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9ec2ff]">SettlingIN Drive</p>
          <h4 className="mt-1 text-lg font-semibold">Live trip map</h4>
          <p className="mt-1 max-w-xl text-sm leading-6 text-[#c5d5e6]">{route?.instruction || `Pickup at ${pickupStop.label}. Drop-off at ${dropoffStop.address || dropoffStop.label}.`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#fbbf24]">Driver</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#9ec2ff]">User</span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">Drop-off</span>
        </div>
      </div>
      <GoogleTripMap path={route?.path ?? []} markers={markers} className="h-72 md:h-[26rem]" />
      <div className="grid gap-3 px-4 py-4">
        {route ? (
          <div className="grid grid-cols-2 gap-3 text-sm">
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Next stop</span>
              <span className="font-semibold">{route.next === "dropoff" ? "Drop-off" : "Pickup"}</span>
            </p>
            <p className="rounded-2xl bg-[#f3f7fb] px-3 py-3">
              <span className="block text-muted">Remaining</span>
              <span className="font-semibold">{formatMiles(route.remainingMiles)} · {formatMinutes(route.remainingMinutes)}</span>
            </p>
          </div>
        ) : null}
        {message ? <p className="text-sm text-muted">{message}</p> : null}
        <div className="flex flex-wrap gap-2">
          <a href={guideUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
            {route?.next === "dropoff" ? "Guide me to drop-off" : "Guide me to pickup"}
          </a>
          <a href={dropoffUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold">Open drop-off in Google Maps</a>
        </div>
      </div>
    </section>
  );
}
