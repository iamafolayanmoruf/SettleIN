import { routeBetween } from "@/lib/pickup/maps";
import { getBooking } from "@/lib/pickup/store";
import type { Destination } from "@/lib/pickup/types";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type LiveBooking = {
  status: string;
  pickupLabel: string;
  pickupLat: string | null;
  pickupLng: string | null;
  dropoffLabel: string;
  dropoffAddress: string;
  dropoffLat: string | null;
  dropoffLng: string | null;
  path: { lat: number; lng: number }[];
  miles: string | null;
  minutes: string | null;
  lastLatitude: string | null;
  lastLongitude: string | null;
  lastSpeed?: string | null;
  lastHeading?: string | null;
  passengerLocation: { lat?: number; lng?: number } | null;
  driverName?: string;
  trackingActive?: boolean;
};

function point(lat: unknown, lng: unknown) {
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { lat: latitude, lng: longitude };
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

function asDestination(label: string, lat: number, lng: number): Destination {
  return { id: label, label, address: label, city: "", county: "", postcode: "", lat, lng };
}

async function loadLive(id: string): Promise<LiveBooking | null> {
  const supabase = await createSupabaseServer();
  if (supabase) {
    const loaded = await supabase.rpc("pickup_live_booking", { job_id: id });
    if (!loaded.error && loaded.data) return loaded.data as LiveBooking;
  }
  const booking = await getBooking(id);
  if (!booking) return null;
  return {
    status: booking.status,
    pickupLabel: booking.quote.origin.label,
    pickupLat: String(booking.quote.origin.lat),
    pickupLng: String(booking.quote.origin.lng),
    dropoffLabel: booking.destination.label,
    dropoffAddress: booking.destination.address || booking.destination.label,
    dropoffLat: String(booking.destination.lat),
    dropoffLng: String(booking.destination.lng),
    path: booking.quote.path,
    miles: String(booking.quote.miles),
    minutes: String(booking.quote.minutes),
    lastLatitude: booking.status === "en_route" && booking.trackingActive && booking.lastLatitude != null ? String(booking.lastLatitude) : null,
    lastLongitude: booking.status === "en_route" && booking.trackingActive && booking.lastLongitude != null ? String(booking.lastLongitude) : null,
    passengerLocation: booking.passengerLocation ?? null,
    driverName: booking.driver?.name ?? "",
    trackingActive: booking.status === "en_route" && booking.trackingActive === true,
  };
}

async function livePayload(booking: LiveBooking) {
  const driver = point(booking.lastLatitude, booking.lastLongitude);
  const user = point(booking.passengerLocation?.lat, booking.passengerLocation?.lng);
  const pickup = point(booking.pickupLat, booking.pickupLng);
  const dropoff = point(booking.dropoffLat, booking.dropoffLng);
  const started = booking.status === "en_route" && booking.trackingActive !== false;
  const origin = driver ?? user ?? pickup;
  let path = Array.isArray(booking.path) ? booking.path : [];
  let miles = Number(booking.miles) || 0;
  let minutes = Number(booking.minutes) || 0;
  let next: "pickup" | "dropoff" | null = null;
  let instruction = "";

  if (started && origin && pickup && dropoff) {
    const headingToPickup = !driver || milesBetween(driver, pickup) > 0.25;
    next = headingToPickup ? "pickup" : "dropoff";
    const target = headingToPickup ? pickup : dropoff;
    const first = await routeBetween({ ...origin, label: driver ? "Driver" : "User" }, asDestination(headingToPickup ? booking.pickupLabel : booking.dropoffLabel, target.lat, target.lng), new Date());
    if (headingToPickup) {
      const second = await routeBetween({ ...pickup, label: booking.pickupLabel }, asDestination(booking.dropoffLabel, dropoff.lat, dropoff.lng), new Date());
      path = [...first.path, ...second.path];
      miles = first.miles + second.miles;
      minutes = first.minutes + second.minutes;
      instruction = driver
        ? `Drive to the pickup at ${booking.pickupLabel}.`
        : `Start from the passenger and drive to ${booking.pickupLabel}.`;
    } else {
      path = first.path;
      miles = first.miles;
      minutes = first.minutes;
      instruction = `Continue to the drop-off at ${booking.dropoffAddress || booking.dropoffLabel}.`;
    }
  }

  return {
    status: booking.status,
    driver,
    user,
    pickup: pickup ? { ...pickup, label: booking.pickupLabel } : null,
    dropoff: dropoff ? { ...dropoff, label: booking.dropoffLabel } : null,
    path,
    miles,
    minutes,
    next,
    instruction,
    guiding: started,
    driverName: booking.driverName || "",
    remainingMiles: miles,
    remainingMinutes: minutes,
    etaAt: started ? new Date(Date.now() + Math.max(0, minutes) * 60000).toISOString() : "",
    speed: started && booking.lastSpeed != null && booking.lastSpeed !== "" ? Number(booking.lastSpeed) : null,
    heading: started && booking.lastHeading != null && booking.lastHeading !== "" ? Number(booking.lastHeading) : null,
  };
}

async function customerBooking(id: string, email: string) {
  const booking = await getBooking(id);
  if (!booking || booking.passenger.email.toLowerCase() !== email.trim().toLowerCase()) return null;
  return booking;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const email = new URL(request.url).searchParams.get("email") ?? "";
  if (!(await customerBooking(id, email))) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  const booking = await loadLive(id);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json(await livePayload(booking));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string; latitude?: number; longitude?: number } | null;
  const here = point(body?.latitude, body?.longitude);
  const email = (body?.email || "").trim().toLowerCase();
  if (!here || !email.includes("@")) return Response.json({ message: "That location could not be saved." }, { status: 400 });
  if (!(await customerBooking(id, email))) return Response.json({ message: "That booking could not be found." }, { status: 404 });

  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "Location sharing is unavailable." }, { status: 503 });
  const saved = await supabase.rpc("record_passenger_location", {
    job_id: id,
    rider_email: email,
    lat: here.lat,
    lng: here.lng,
  });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  const booking = await loadLive(id);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json(await livePayload(booking));
}
