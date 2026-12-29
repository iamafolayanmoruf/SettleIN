import { reconcileSession } from "@/lib/payments/engine";
import { withDriverPhotos } from "@/lib/pickup/photos";
import { loadPayable } from "@/lib/pickup/payments";
import { customerBookingView, markPickupCancelled } from "@/lib/pickup/finance";
import { getBooking } from "@/lib/pickup/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const booking = await loadPayable(id);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  const supabase = await createSupabaseServer();
  const driver = await withDriverPhotos(supabase, booking.driver);
  return Response.json({ booking: { ...customerBookingView(booking), driver } });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string; action?: string; sessionId?: string } | null;
  if (body?.action === "tip-reconcile") {
    const supabase = await createSupabaseServer();
    const user = supabase ? (await supabase.auth.getUser()).data.user : null;
    if (!user) return Response.json({ message: "Sign in to confirm this tip." }, { status: 401 });
    if (!body.sessionId) return Response.json({ message: "Missing payment session." }, { status: 400 });
    const result = await reconcileSession(body.sessionId, "reconciliation");
    return Response.json(result, { status: result.ok ? 200 : 402 });
  }
  const booking = await getBooking(id);
  if (!booking || booking.passenger.email.toLowerCase() !== (body?.email || "").trim().toLowerCase()) {
    return Response.json({ message: "That booking could not be found." }, { status: 404 });
  }
  if (body?.action === "confirm") {
    const supabase = await createSupabaseServer();
    const user = supabase ? (await supabase.auth.getUser()).data.user : null;
    if (!supabase || !user) return Response.json({ message: "Sign in to confirm this ride." }, { status: 401 });
    const confirmed = await supabase.rpc("passenger_confirm_trip", { job_id: id });
    if (confirmed.error) return Response.json({ message: confirmed.error.message }, { status: 400 });
    const next = await getBooking(id);
    return Response.json({ booking: next ? customerBookingView(next) : confirmed.data });
  }
  if (body?.action !== "cancel") return Response.json({ message: "Nothing to update." }, { status: 400 });
  if (booking.status !== "pending_driver" && booking.status !== "assignment_pending" && booking.status !== "driver_assigned" && booking.status !== "preparing") {
    return Response.json({ message: "This ride can no longer be cancelled here." }, { status: 409 });
  }
  const next = await markPickupCancelled({ ...booking, driver: null }, "Cancelled by the customer", booking.passenger.email);
  return Response.json({ booking: customerBookingView(next) });
}
