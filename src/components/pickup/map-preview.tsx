"use client";

import { useEffect, useMemo, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { GoogleTripMap, type TripMarker } from "./google-trip-map";

type Point = { lat: number; lng: number };

export function MapPreview({
  path,
  origin,
  destination,
  miles,
  minutes,
  loading,
}: {
  path: Point[];
  origin: string;
  destination: string;
  miles: number | null;
  minutes: number | null;
  loading: boolean;
}) {
  const [you, setYou] = useState<Point | null>(null);
  const [locating, setLocating] = useState(true);
  const [denied, setDenied] = useState(false);
  const route = path.length >= 2;

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocating(false);
      setDenied(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setYou({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        setDenied(true);
        setLocating(false);
      },
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: 12_000 },
    );
  }, []);

  const markers = useMemo(() => {
    const pins: TripMarker[] = [];
    if (you) pins.push({ point: you, kind: "user", label: "User" });
    if (path[0]) pins.push({ point: path[0], kind: "pickup", label: "Pickup" });
    if (path.length >= 2) pins.push({ point: path[path.length - 1], kind: "dropoff", label: "Drop-off" });
    return pins;
  }, [path, you]);

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border bg-surface">
      <div className="relative h-72 overflow-hidden md:h-[28rem]">
        <GoogleTripMap path={path} markers={markers} className="h-full" />
        {!route && !you && !locating ? (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-xl bg-background/90 px-3 py-2 text-center text-sm text-muted">
            {denied ? "Allow location to see where you are. The driver route appears once you choose a destination." : "Choose a destination to see the driver route."}
          </div>
        ) : null}
        {loading || locating ? (
          <div className="absolute inset-0 grid place-items-center bg-background/55">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label={locating ? "Finding your location" : "Updating the route"} />
          </div>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-border px-4 py-3 text-sm">
        <p>
          <span className="block text-muted">Driver distance</span>
          <span className="font-semibold">{miles == null ? "—" : formatMiles(miles)}</span>
        </p>
        <p>
          <span className="block text-muted">Driver time</span>
          <span className="font-semibold">{minutes == null ? "—" : formatMinutes(minutes)}</span>
        </p>
        <p className="col-span-2 text-muted">
          {route ? `${origin || "Pickup"} to ${destination || "drop-off"}` : you ? "You are here. Choose where the driver should drop you." : "Pickup to drop-off"}
        </p>
      </div>
    </div>
  );
}
