"use client";

import { GoogleTripMap, type TripMarker } from "./google-trip-map";

type Point = { latitude: number; longitude: number };
type Place = { label: string; latitude: number | null; longitude: number | null };

export function TripMap({ points, pickup, destination }: { points: Point[]; pickup?: Place; destination?: Place }) {
  const path = points.map((point) => ({ lat: point.latitude, lng: point.longitude }));
  const driver = path.at(-1);
  const markers: TripMarker[] = [];
  if (driver) markers.push({ point: driver, kind: "driver", label: "Driver" });
  if (pickup?.latitude != null && pickup.longitude != null) markers.push({ point: { lat: pickup.latitude, lng: pickup.longitude }, kind: "pickup", label: "Pickup" });
  if (destination?.latitude != null && destination.longitude != null) markers.push({ point: { lat: destination.latitude, lng: destination.longitude }, kind: "dropoff", label: "Destination" });
  return (
    <GoogleTripMap
      path={path}
      markers={markers}
      className="h-56 overflow-hidden rounded-2xl border border-border"
    />
  );
}
