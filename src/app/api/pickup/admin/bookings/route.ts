import { requirePermission } from "@/lib/admin/permissions";
import { adminToken } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { verifiedDrivers } from "@/lib/pickup/drivers";
import { listBookings, saveBooking } from "@/lib/pickup/store";
import type { PickupBooking } from "@/lib/pickup/types";

export const dynamic = "force-dynamic";

const statuses = ["pending_driver", "driver_assigned", "en_route", "picked_up", "completed", "cancelled"] as const;

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const bookings = (await listBookings()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({ bookings, drivers: verifiedDrivers() });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { id?: string; driverName?: string; status?: PickupBooking["status"] } | null;
  const bookings = await listBookings();
  const current = bookings.find((booking) => booking.id === body?.id);
  if (!current) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  const driver = body?.driverName ? verifiedDrivers().find((item) => item.name === body.driverName) : null;
  if (body?.driverName && !driver) return Response.json({ message: "Choose a verified driver." }, { status: 422 });
  const status = body?.status && statuses.includes(body.status as (typeof statuses)[number]) ? body.status : driver ? "driver_assigned" : current.status;
  const next: PickupBooking = {
    ...current,
    status,
    driver: driver ? { ...driver, etaMinutes: 15 } : status === "pending_driver" || status === "cancelled" ? null : current.driver,
  };
  await saveBooking(next);
  if (status === "completed" || status === "cancelled") {
    const supabase = await createSupabaseServer();
    const token = adminToken();
    if (supabase && token) await supabase.rpc("remember_admin_token", { token });
    if (supabase) await supabase.rpc("close_service_request", { request_id: next.id, token });
  }
  return Response.json({ booking: next });
}
