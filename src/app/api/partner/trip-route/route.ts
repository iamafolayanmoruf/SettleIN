import { routeBetween } from "@/lib/pickup/maps";
import { asTripStop, type TripStop } from "@/lib/pickup/navigation";
import { getBooking } from "@/lib/pickup/store";
import type { Destination } from "@/lib/pickup/types";

import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Job = {
  id: string;
  kind: string;
  mine: boolean;
  status: string;
  pickup?: unknown;
  dropoff?: unknown;
};

function asDestination(stop: TripStop): Destination {
  return {
    id: stop.label,
    label: stop.label,
    address: stop.address || stop.label,
    city: "",
    county: "",
    postcode: "",
    lat: stop.lat ?? 0,
    lng: stop.lng ?? 0,
  };
}

function hasPoint(stop: TripStop | null): stop is TripStop & { lat: number; lng: number } {
  return Boolean(stop && Number.isFinite(stop.lat) && Number.isFinite(stop.lng));
}

function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radius = 3958.8;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as the assigned driver." }, { status: 401 });

  const url = new URL(request.url);
  const id = url.searchParams.get("id")?.trim() ?? "";
  const latitude = Number(url.searchParams.get("lat"));
  const longitude = Number(url.searchParams.get("lng"));
  if (!id) return Response.json({ message: "Choose a trip." }, { status: 400 });

  const listed = await supabase.rpc("list_driver_jobs");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const parsed = typeof listed.data === "string" ? JSON.parse(listed.data) as unknown : listed.data;
  const jobs = Array.isArray(parsed) ? parsed as Job[] : [];
  const job = jobs.find((item) => item.id === id && item.mine && item.kind === "pickup");
  if (!job) return Response.json({ message: "This trip is assigned to another driver." }, { status: 403 });
  if (job.status !== "en_route") return Response.json({ message: "Start the trip to open navigation." }, { status: 400 });

  const pickup = asTripStop(job.pickup, "Airport pickup");
  const dropoff = asTripStop(job.dropoff, "Drop-off");
  if (!hasPoint(pickup) || !hasPoint(dropoff)) {
    return Response.json({ message: "This trip does not have map coordinates yet.", pickup, dropoff }, { status: 422 });
  }

  const shared = await supabase.rpc("trip_passenger_location", { job_id: id });
  const sharedPoint = shared.data && typeof shared.data === "object" ? shared.data as { lat?: unknown; lng?: unknown } : null;
  const booking = sharedPoint ? null : await getBooking(id);
  const passengerLat = Number(sharedPoint?.lat ?? booking?.passengerLocation?.lat);
  const passengerLng = Number(sharedPoint?.lng ?? booking?.passengerLocation?.lng);
  const passenger = Number.isFinite(passengerLat) && Number.isFinite(passengerLng) ? { lat: passengerLat, lng: passengerLng } : null;
  const driver = Number.isFinite(latitude) && Number.isFinite(longitude) ? { lat: latitude, lng: longitude } : null;
  const origin = driver ?? passenger;
  const headingToPickup = !driver || milesBetween(driver, pickup) > 0.25;
  const start = origin ?? { lat: pickup.lat, lng: pickup.lng };
  const toPickup = headingToPickup
    ? await routeBetween({ ...start, label: driver ? "Driver" : "User" }, asDestination(pickup), new Date())
    : null;
  const toDropoff = await routeBetween(
    headingToPickup ? { lat: pickup.lat, lng: pickup.lng, label: pickup.label } : { ...start, label: driver ? "Driver" : "User" },
    asDestination(dropoff),
    new Date(),
  );
  const path = [...(toPickup?.path ?? []), ...toDropoff.path];
  const next = headingToPickup ? "pickup" : "dropoff";
  const instruction = headingToPickup
    ? driver
      ? `Drive to the pickup at ${pickup.label}.`
      : `Start from the passenger and drive to ${pickup.label}.`
    : `Continue to the drop-off at ${dropoff.address || dropoff.label}.`;

  return Response.json({
    pickup,
    dropoff,
    user: passenger ?? { lat: pickup.lat, lng: pickup.lng },
    driver,
    provider: toPickup?.provider === "google" || toDropoff.provider === "google" ? "google" : "estimate",
    miles: (toPickup?.miles ?? 0) + toDropoff.miles,
    minutes: (toPickup?.minutes ?? 0) + toDropoff.minutes,
    toPickup: toPickup ? { miles: toPickup.miles, minutes: toPickup.minutes, path: toPickup.path } : null,
    toDropoff: { miles: toDropoff.miles, minutes: toDropoff.minutes, path: toDropoff.path },
    path,
    next,
    instruction,
    remainingMiles: headingToPickup ? (toPickup?.miles ?? 0) : toDropoff.miles,
    remainingMinutes: headingToPickup ? (toPickup?.minutes ?? 0) : toDropoff.minutes,
    etaAt: new Date(Date.now() + Math.max(0, headingToPickup ? (toPickup?.minutes ?? 0) : toDropoff.minutes) * 60000).toISOString(),
  });
}
