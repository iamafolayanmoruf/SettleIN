import { saveAccountNotice } from "@/lib/notifications/save";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { getBooking } from "./store";

export type TripPoint = {
  latitude: number;
  longitude: number;
  speed: number | null;
  accuracy: number | null;
  recordedAt: string;
};

export type LiveTrip = {
  id: string;
  reference: string;
  customer: string;
  driver: string;
  airport: string;
  destination: string;
  status: string;
  startedAt: string;
  lastLocationAt: string;
  completedAt: string;
  farePence: number;
  tipPence: number;
  rating: number | null;
  review: string;
  durationMinutes: number | null;
  points: TripPoint[];
};

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function customerName(payload: Record<string, unknown>) {
  const passenger = (payload.passenger ?? {}) as { firstName?: string; lastName?: string };
  return [passenger.firstName, passenger.lastName].filter(Boolean).join(" ") || "Customer";
}

function durationMinutes(start: string, end: string) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return null;
  return Math.max(1, Math.round((to - from) / 60000));
}

export async function purgeExpiredTripLocations() {
  const supabase = await db();
  if (!supabase) return;
  await supabase.from("pickup_trip_locations").delete().lt("retain_until", new Date().toISOString());
}

export async function listLiveTrips(includeHistory: boolean) {
  await purgeExpiredTripLocations();
  const supabase = await db();
  if (!supabase) return [] as LiveTrip[];
  const { data } = await supabase.from("pickup_bookings").select("id, payload").order("created_at", { ascending: false });
  const reviews = await supabase.from("pickup_trip_reviews").select("booking_id, rating, comment, tip_pence, tip_status");
  const reviewMap = new Map((reviews.data ?? []).map((row) => [String(row.booking_id), row]));
  const trips: LiveTrip[] = [];
  for (const row of data ?? []) {
    const payload = (row.payload ?? {}) as Record<string, unknown>;
    const status = String(payload.status ?? "");
    if (includeHistory) {
      if (status !== "completed" && status !== "picked_up") continue;
    } else if (status !== "en_route") {
      continue;
    }
    const flight = (payload.flight ?? {}) as { airportLabel?: string };
    const destination = (payload.destination ?? {}) as { label?: string; address?: string };
    const driver = (payload.driver ?? {}) as { name?: string };
    const review = reviewMap.get(String(row.id));
    const startedAt = String(payload.rideStartedAt ?? "");
    const completedAt = String(payload.tripCompletedAt || payload.driverCompletedAt || "");
    let points: TripPoint[] = [];
    if (includeHistory || status === "en_route") {
      const locations = await supabase
        .from("pickup_trip_locations")
        .select("latitude, longitude, speed, accuracy, recorded_at")
        .eq("booking_id", row.id)
        .gte("retain_until", new Date().toISOString())
        .order("recorded_at", { ascending: true });
      points = (locations.data ?? []).map((item) => ({
        latitude: Number(item.latitude),
        longitude: Number(item.longitude),
        speed: item.speed == null ? null : Number(item.speed),
        accuracy: item.accuracy == null ? null : Number(item.accuracy),
        recordedAt: String(item.recorded_at),
      }));
    }
    trips.push({
      id: String(row.id),
      reference: String(payload.reference ?? row.id),
      customer: customerName(payload),
      driver: String(driver.name || "Driver"),
      airport: String(flight.airportLabel || ""),
      destination: String(destination.address || destination.label || ""),
      status: status === "en_route" ? "Live" : "Completed",
      startedAt,
      lastLocationAt: String(payload.lastLocationAt || points.at(-1)?.recordedAt || ""),
      completedAt,
      farePence: Number(payload.totalPence ?? 0),
      tipPence: review?.tip_status === "paid" || !review?.tip_pence ? Number(review?.tip_pence ?? 0) : 0,
      rating: review ? Number(review.rating) : null,
      review: review ? String(review.comment ?? "") : "",
      durationMinutes: durationMinutes(startedAt, completedAt),
      points,
    });
  }
  return trips;
}

export async function loadTripReview(bookingId: string, userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.from("pickup_trip_reviews").select("rating, comment, tip_pence, tip_status").eq("booking_id", bookingId).eq("user_id", userId).maybeSingle();
  if (!data) return null;
  return { rating: Number(data.rating), comment: String(data.comment ?? ""), tipPence: Number(data.tip_pence ?? 0), tipStatus: String(data.tip_status ?? "") };
}

export async function loadTripReviewSkip(bookingId: string, userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return false;
  const { data } = await supabase.from("pickup_trip_review_skips").select("booking_id").eq("booking_id", bookingId).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

export async function skipTripReview(bookingId: string, userId: string) {
  const booking = await getBooking(bookingId);
  if (!booking || booking.status !== "completed") return { ok: false as const, message: "You can skip a review after the trip has been completed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The review could not be skipped." };
  const existing = await supabase.from("pickup_trip_review_skips").select("booking_id").eq("booking_id", bookingId).eq("user_id", userId).maybeSingle();
  if (existing.data) return { ok: true as const };
  const { error } = await supabase.from("pickup_trip_review_skips").insert({ booking_id: bookingId, user_id: userId });
  if (error && error.code !== "23505") return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function saveTripReview(input: { bookingId: string; userId: string; rating: number; comment: string; tipPence: number }) {
  const booking = await getBooking(input.bookingId);
  if (!booking || booking.status !== "completed") return { ok: false as const, message: "Review this trip after it has been completed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The review could not be saved." };
  const driverId = booking.driver?.partnerId || null;
  const tipPence = Math.max(0, Math.round(input.tipPence));
  const { error } = await supabase.from("pickup_trip_reviews").upsert({
    booking_id: input.bookingId,
    user_id: input.userId,
    driver_id: driverId,
    rating: input.rating,
    comment: input.comment.slice(0, 2000),
    tip_pence: tipPence,
    tip_status: tipPence > 0 ? "pending" : "",
  });
  if (error) return { ok: false as const, message: error.message };
  if (driverId) {
    const reviews = await supabase.from("pickup_trip_reviews").select("rating").eq("driver_id", driverId);
    const ratings = (reviews.data ?? []).map((row) => Number(row.rating)).filter((value) => value >= 1);
    const average = ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : input.rating;
    const current = await getBooking(input.bookingId);
    if (current?.driver) {
      const { saveBooking } = await import("./store");
      await saveBooking({ ...current, driver: { ...current.driver, rating: Math.round(average * 10) / 10 } });
    }
    const session = await createSupabaseServer();
    if (session) {
      await saveAccountNotice(session, {
        accountId: driverId,
        title: tipPence > 0 ? "New review and tip" : "New review",
        body: tipPence > 0 ? "A customer left a review. The tip is recorded separately once payment is verified." : "A customer left a review for your airport pickup.",
        category: "Airport Pickup",
        href: "/dashboard",
      });
    }
  }
  return { ok: true as const, tipPence };
}

export async function markPickupTipPaid(requestId: string) {
  const bookingId = requestId.replace(/:tip$/, "");
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The tip could not be confirmed." };
  const { data } = await supabase.from("pickup_trip_reviews").select("driver_id, tip_pence, tip_status").eq("booking_id", bookingId).maybeSingle();
  if (!data) return { ok: false as const, message: "That tip could not be found." };
  if (data.tip_status === "paid") return { ok: true as const };
  const { error } = await supabase.from("pickup_trip_reviews").update({ tip_status: "paid" }).eq("booking_id", bookingId);
  if (error) return { ok: false as const, message: error.message };
  if (data.driver_id) {
    const session = await createSupabaseServer();
    if (session) {
      await saveAccountNotice(session, {
        accountId: String(data.driver_id),
        title: "Tip received",
        body: "A customer tip for your airport pickup has been verified.",
        category: "Airport Pickup",
        href: "/dashboard",
      });
    }
  }
  return { ok: true as const };
}
