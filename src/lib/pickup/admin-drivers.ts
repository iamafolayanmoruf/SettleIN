import type { AdminDriverStatus, AdminPickupDriver, AdminVehicleSize } from "./admin-driver-types";
import { airportById } from "./airports";
import { pickupAdminClient } from "./admin-client";
import { listBookings } from "./store";
import type { PickupBooking } from "./types";

export type { AdminPickupDriver };

const sizeLabel: Record<AdminVehicleSize, string> = {
  small: "Small Vehicle",
  large: "Large Vehicle",
  xl: "XL",
  xxl: "XXL",
};

function vehicleSize(seats: number): AdminVehicleSize {
  if (seats >= 8) return "xxl";
  if (seats >= 7) return "xl";
  if (seats >= 5) return "large";
  return "small";
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function milesBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

async function signedPhoto(path: string, current: string) {
  if (current.startsWith("http")) return current;
  if (!path) return "";
  const client = await pickupAdminClient();
  if (!client) return "";
  const signed = await client.storage.from("driver-documents").createSignedUrl(path, 60 * 60 * 12);
  return signed.data?.signedUrl || "";
}

async function busyDriverIds() {
  const busy = new Set<string>();
  for (const booking of await listBookings()) {
    if (booking.driver?.partnerId && (booking.status === "en_route" || booking.status === "picked_up" || booking.status === "preparing")) {
      busy.add(booking.driver.partnerId);
    }
  }
  return busy;
}

async function driversFromRpc(): Promise<AdminPickupDriver[] | null> {
  const client = await pickupAdminClient();
  if (!client) return null;
  const listed = await client.rpc("admin_pickup_drivers");
  if (listed.error || listed.data == null) return null;
  const rows = (typeof listed.data === "string" ? JSON.parse(listed.data) : listed.data) as Record<string, unknown>[];
  if (!Array.isArray(rows)) return null;
  const busy = await busyDriverIds();
  const drivers: AdminPickupDriver[] = [];
  for (const row of rows) {
    const id = text(row.partnerId);
    const name = text(row.name) || "Driver";
    const seats = Number(row.seats);
    const size = vehicleSize(Number.isFinite(seats) && seats > 0 ? seats : 4);
    const online = Boolean(row.online);
    const lat = Number(row.lat);
    const lng = Number(row.lng);
    drivers.push({
      partnerId: id,
      name,
      phone: text(row.phone),
      email: text(row.email),
      sms: Boolean(row.sms),
      status: busy.has(id) ? "Busy" : online ? "Available" : "Offline",
      rating: Number(row.rating) || 5,
      model: [text(row.make), text(row.model)].filter(Boolean).join(" ") || "Car",
      registration: text(row.plate),
      vehicleSize: size,
      vehicleLabel: sizeLabel[size],
      city: text(row.city),
      photoUrl: await signedPhoto(text(row.photoPath), text(row.avatarUrl)),
      initials: name.slice(0, 1).toUpperCase(),
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      verified: row.verified === true,
      verifiedAt: text(row.verifiedAt),
      verifiedBy: text(row.verifiedBy),
      checksApproved: row.checksApproved !== false,
    });
  }
  return drivers;
}

export async function listAdminPickupDrivers(): Promise<AdminPickupDriver[]> {
  const fromRpc = await driversFromRpc();
  if (fromRpc) return fromRpc;
  const client = await pickupAdminClient();
  if (!client) return [];
  const [{ data: profiles }, { data: applications }, { data: reviews }, { data: locations }] = await Promise.all([
    client.from("profiles").select("id, first_name, last_name, phone, city, partner_online, partner_sms, partner_role, verification_status, account_type, avatar_url, partner_verified, partner_verified_at, partner_verified_by").eq("account_type", "partner").eq("verification_status", "approved"),
    client.from("partner_applications").select("user_id, category, status, payload"),
    client.from("pickup_trip_reviews").select("driver_id, rating"),
    client.from("pickup_trip_locations").select("driver_id, latitude, longitude, recorded_at").order("recorded_at", { ascending: false }).limit(400),
  ]);

  const applicationById = new Map((applications ?? []).map((row) => [String(row.user_id), row]));
  const ratings = new Map<string, number[]>();
  for (const row of reviews ?? []) {
    const id = String(row.driver_id || "");
    const rating = Number(row.rating);
    if (!id || rating < 1) continue;
    ratings.set(id, [...(ratings.get(id) ?? []), rating]);
  }
  const latestLocation = new Map<string, { lat: number; lng: number }>();
  for (const row of locations ?? []) {
    const id = String(row.driver_id || "");
    if (!id || latestLocation.has(id)) continue;
    const lat = Number(row.latitude);
    const lng = Number(row.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) latestLocation.set(id, { lat, lng });
  }

  const bookings = await listBookings();
  const busy = new Set<string>();
  for (const booking of bookings) {
    if (booking.driver?.partnerId && (booking.status === "en_route" || booking.status === "picked_up" || booking.status === "preparing")) {
      busy.add(booking.driver.partnerId);
    }
  }

  const drivers: AdminPickupDriver[] = [];
  for (const profile of profiles ?? []) {
    const id = String(profile.id);
    const application = applicationById.get(id);
    const payload = (application?.payload ?? {}) as Record<string, unknown>;
    const role = `${profile.partner_role || ""} ${application?.category || ""} ${text(payload.category)}`.toLowerCase();
    if (!role.includes("driver") && !role.includes("pickup")) continue;
    const personal = (payload.personal ?? {}) as Record<string, unknown>;
    const driver = (payload.driver ?? {}) as Record<string, unknown>;
    const photos = (driver.photos ?? {}) as Record<string, { path?: string } | null>;
    const identity = (payload.identity ?? {}) as { selfie?: { path?: string } | null };
    const name = `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || `${text(personal.firstName)} ${text(personal.lastName)}`.trim() || "Driver";
    const seats = Number(driver.seats);
    const size = vehicleSize(Number.isFinite(seats) ? seats : 4);
    const model = [text(driver.make), text(driver.model)].filter(Boolean).join(" ") || "Car";
    const scores = ratings.get(id) ?? [];
    const rating = scores.length ? Math.round((scores.reduce((sum, value) => sum + value, 0) / scores.length) * 10) / 10 : 5;
    const online = Boolean(profile.partner_online);
    const status: AdminDriverStatus = busy.has(id) ? "Busy" : online ? "Available" : "Offline";
    const photoPath = text(identity.selfie?.path) || text(photos.front?.path);
    const avatar = text(profile.avatar_url);
    const location = latestLocation.get(id) ?? null;
    drivers.push({
      partnerId: id,
      name,
      phone: text(profile.phone) || text(personal.phone),
      email: text(personal.email),
      sms: Boolean(profile.partner_sms),
      status,
      rating,
      model,
      registration: text(driver.plate),
      vehicleSize: size,
      vehicleLabel: sizeLabel[size],
      city: text(profile.city) || text(personal.city),
      photoUrl: await signedPhoto(photoPath, avatar.startsWith("http") ? avatar : ""),
      initials: name.slice(0, 1).toUpperCase(),
      lat: location?.lat ?? null,
      lng: location?.lng ?? null,
      verified: profile.partner_verified === true,
      verifiedAt: text(profile.partner_verified_at),
      verifiedBy: text(profile.partner_verified_by),
      checksApproved: profile.verification_status === "approved",
    });
  }
  return drivers.sort((a, b) => a.name.localeCompare(b.name));
}

export function distanceToAirport(driver: AdminPickupDriver, booking: PickupBooking) {
  if (driver.lat == null || driver.lng == null) return null;
  const airport = airportById(booking.flight.airportId);
  const lat = airport?.lat ?? booking.quote?.origin?.lat;
  const lng = airport?.lng ?? booking.quote?.origin?.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return milesBetween({ lat: driver.lat, lng: driver.lng }, { lat, lng });
}
