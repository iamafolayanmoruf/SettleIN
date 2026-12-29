"use client";

import { useEffect, useMemo, useState } from "react";
import { formatMiles, formatMinutes } from "@/lib/pickup/money";
import { GoogleTripMap, type TripMarker } from "./google-trip-map";

type Point = { lat: number; lng: number };
type LiveTrip = {
  status: string;
  driver: Point | null;
  user: Point | null;
  pickup: (Point & { label: string }) | null;
  dropoff: (Point & { label: string }) | null;
  path: Point[];
  miles: number;
  minutes: number;
  instruction: string;
  guiding: boolean;
};

export function LiveTripMap({ bookingId, email, fallbackPath }: { bookingId: string; email: string; fallbackPath: Point[] }) {
  const [live, setLive] = useState<LiveTrip | null>(null);
  const [here, setHere] = useState<Point | null>(null);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const response = await fetch(`/api/pickup/bookings/${bookingId}/live`);
      const body = (await response.json().catch(() => null)) as LiveTrip | null;
      if (!cancelled && response.ok && body) setLive(body);
    }
    void load();
    const timer = window.setInterval(() => void load(), 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [bookingId]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (position) => setHere({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    if (!here || !["driver_assigned", "preparing", "en_route", "picked_up"].includes(live?.status ?? "")) return;
    const send = () => {
      void fetch(`/api/pickup/bookings/${bookingId}/live`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, latitude: here.lat, longitude: here.lng }),
      });
    };
    send();
    const timer = window.setInterval(send, 8000);
    return () => window.clearInterval(timer);
  }, [bookingId, email, here, live?.status]);

  const user = here ?? live?.user ?? null;
  const markers = useMemo(() => {
    const pins: TripMarker[] = [];
    if (live?.driver) pins.push({ point: live.driver, kind: "driver", label: "Driver" });
    if (user) pins.push({ point: user, kind: "user", label: "User" });
    if (live?.pickup) pins.push({ point: live.pickup, kind: "pickup", label: "Pickup" });
    if (live?.dropoff) pins.push({ point: live.dropoff, kind: "dropoff", label: "Drop-off" });
    return pins;
  }, [live, user]);

  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div>
          <h2 className="text-lg font-semibold">{live?.guiding ? "Your driver is on the way" : "Trip map"}</h2>
          <p className="text-sm text-muted">{live?.instruction || "The map shows you and your driver once the trip starts."}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-[#fff4de] px-3 py-1 text-[#92400e]">Driver</span>
          <span className="rounded-full bg-[#e7f0ff] px-3 py-1 text-primary">User</span>
        </div>
      </div>
      <GoogleTripMap path={live?.path?.length ? live.path : fallbackPath} markers={markers} className="h-72 md:h-[28rem]" />
      {live?.guiding ? (
        <p className="border-t border-border px-4 py-3 text-sm">
          Trip distance {formatMiles(live.miles)} · {formatMinutes(live.minutes)}
        </p>
      ) : null}
    </section>
  );
}
