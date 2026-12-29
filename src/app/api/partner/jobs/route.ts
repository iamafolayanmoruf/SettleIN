import { afterDriverAccepted } from "@/lib/pickup/assignment";
import { notifyCustomer } from "@/lib/pickup/dispatch";
import { withDriverPhotos } from "@/lib/pickup/photos";
import { settleCompletedPickup } from "@/lib/pickup/finance";
import { getBooking } from "@/lib/pickup/store";
import type { DriverProfile } from "@/lib/pickup/types";
import { flushMobilePush } from "@/lib/notifications/push";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  await supabase.rpc("expire_pickup_assignments");
  const listed = await supabase.rpc("list_driver_jobs");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const parsed = typeof listed.data === "string" ? JSON.parse(listed.data) as unknown : listed.data;
  const jobs = Array.isArray(parsed) ? parsed : [];
  return Response.json({ jobs });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string } | null;
  const id = body?.id?.trim() ?? "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action === "ignore") {
    const ignored = await supabase.rpc("ignore_pickup_job", { job_id: id });
    if (ignored.error) return Response.json({ message: ignored.error.message }, { status: 400 });
    return Response.json({ ok: true });
  }
  if (body?.action === "decline") {
    const declined = await supabase.rpc("decline_pickup_assignment", { job_id: id });
    if (declined.error) return Response.json({ message: declined.error.message }, { status: 400 });
    return Response.json({ booking: declined.data });
  }
  if (body?.action === "cancel") {
    const cancelled = await supabase.rpc("cancel_pickup_assignment", { job_id: id });
    if (cancelled.error) return Response.json({ message: cancelled.error.message }, { status: 400 });
    const booking = await getBooking(id);
    if (booking) {
      await notifyCustomer(
        booking,
        "Your airport pickup is being reassigned.",
        "Your airport pickup is being reassigned. Our team is arranging another driver for your booking. Your pickup remains confirmed, and we will notify you as soon as your new driver is assigned.",
      );
    }
    return Response.json({ booking: cancelled.data });
  }
  if (body?.action === "prepare") {
    const prepared = await supabase.rpc("driver_prepare_pickup", { job_id: id });
    if (prepared.error) return Response.json({ message: prepared.error.message }, { status: 400 });
    const booking = await getBooking(id);
    if (booking) await notifyCustomer(booking, "Driver Preparing for Pickup", "Your driver is preparing for your airport pickup.");
    await flushMobilePush().catch(() => undefined);
    return Response.json({ booking: prepared.data });
  }
  if (body?.action === "arrive") {
    const arrived = await supabase.rpc("driver_arrive_pickup", { job_id: id });
    if (arrived.error) return Response.json({ message: arrived.error.message }, { status: 400 });
    await flushMobilePush().catch(() => undefined);
    return Response.json({ booking: arrived.data });
  }
  if (body?.action === "pickup") {
    const picked = await supabase.rpc("driver_passenger_picked_up", { job_id: id });
    if (picked.error) return Response.json({ message: picked.error.message }, { status: 400 });
    await flushMobilePush().catch(() => undefined);
    return Response.json({ booking: picked.data });
  }
  if (body?.action === "start") {
    const location = body as { latitude?: number; longitude?: number; speed?: number | null; accuracy?: number | null; heading?: number | null };
    if (!Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) {
      return Response.json({ message: "Live location is required while completing airport pickup bookings. Please enable location services to begin your trip." }, { status: 400 });
    }
    const current = await getBooking(id);
    const pickupDate = current?.flight.arrivalDate?.trim() ?? "";
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
    if (pickupDate && pickupDate > today) {
      return Response.json({ message: "Start Trip opens on the pickup date." }, { status: 400 });
    }
    const started = await supabase.rpc("driver_start_trip", { job_id: id });
    if (started.error) return Response.json({ message: started.error.message }, { status: 400 });
    const booking = await getBooking(id);
    if (booking) await notifyCustomer(booking, "Trip Started", "Your driver has started the journey.");
    const recorded = await supabase.rpc("record_trip_location", {
      job_id: id,
      lat: Number(location.latitude),
      lng: Number(location.longitude),
      spd: location.speed == null ? null : Number(location.speed),
      acc: location.accuracy == null ? null : Number(location.accuracy),
      hdg: location.heading == null || !Number.isFinite(Number(location.heading)) ? null : Number(location.heading),
    });
    if (recorded.error) return Response.json({ message: recorded.error.message }, { status: 400 });
    await flushMobilePush().catch(() => undefined);
    return Response.json({ booking: started.data });
  }
  if (body?.action === "deliver") {
    const location = body as { latitude?: number; longitude?: number; speed?: number | null; accuracy?: number | null; heading?: number | null };
    if (Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))) {
      await supabase.rpc("record_trip_location", {
        job_id: id,
        lat: Number(location.latitude),
        lng: Number(location.longitude),
        spd: location.speed == null ? null : Number(location.speed),
        acc: location.accuracy == null ? null : Number(location.accuracy),
        hdg: location.heading == null || !Number.isFinite(Number(location.heading)) ? null : Number(location.heading),
      });
    }
    const delivered = await supabase.rpc("driver_complete_trip", { job_id: id });
    if (delivered.error) return Response.json({ message: delivered.error.message }, { status: 400 });
    const booking = await getBooking(id);
    if (booking) {
      await settleCompletedPickup(booking.id, user.id);
      await notifyCustomer(booking, "Trip completed", "Your airport pickup has been completed. Please rate your driver and leave a review.");
    }
    await flushMobilePush().catch(() => undefined);
    return Response.json({ earning: delivered.data });
  }
  const accepted = await supabase.rpc("accept_driver_job", { job_id: id });
  if (accepted.error) return Response.json({ message: accepted.error.message }, { status: 400 });
  if ((accepted.data as { kind?: string } | null)?.kind === "pickup") await afterDriverAccepted(id);
  const driver = await withDriverPhotos(supabase, accepted.data as DriverProfile);
  return Response.json({ driver });
}
