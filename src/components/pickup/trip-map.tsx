"use client";

import { GoogleTripMap } from "./google-trip-map";

type Point = { latitude: number; longitude: number };

export function TripMap({ points }: { points: Point[] }) {
  const path = points.map((point) => ({ lat: point.latitude, lng: point.longitude }));
  const driver = path.at(-1);
  return (
    <GoogleTripMap
      path={path}
      markers={driver ? [{ point: driver, kind: "driver", label: "Driver" }] : []}
      className="h-56 overflow-hidden rounded-2xl border border-border"
    />
  );
}
