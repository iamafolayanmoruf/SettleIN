import { routeBetween } from "@/lib/pickup/maps";
import { asTripStop, type TripStop } from "@/lib/pickup/navigation";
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

  const here = Number.isFinite(latitude) && Number.isFinite(longitude) ? { lat: latitude, lng: longitude, label: "You" } : null;
  const toPickup = here ? await routeBetween(here, asDestination(pickup), null) : null;
  const toDropoff = await routeBetween({ lat: pickup.lat, lng: pickup.lng, label: pickup.label }, asDestination(dropoff), null);
  const path = [...(toPickup?.path ?? []), ...toDropoff.path];

  return Response.json({
    pickup,
    dropoff,
    provider: toPickup?.provider === "google" || toDropoff.provider === "google" ? "google" : "estimate",
    miles: (toPickup?.miles ?? 0) + toDropoff.miles,
    minutes: (toPickup?.minutes ?? 0) + toDropoff.minutes,
    toPickup: toPickup ? { miles: toPickup.miles, minutes: toPickup.minutes, path: toPickup.path } : null,
    toDropoff: { miles: toDropoff.miles, minutes: toDropoff.minutes, path: toDropoff.path },
    path,
  });
}
