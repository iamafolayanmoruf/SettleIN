import { requirePermission } from "@/lib/admin/permissions";
import { adminToken } from "@/lib/pickup/admin-auth";
import { adminDrivers, assignDriverByAdmin, expireAssignments, listAudit, saveAssignmentMinutes } from "@/lib/pickup/assignment";
import { assignmentMinutes } from "@/lib/pickup/dispatch";
import { createSupabaseServer } from "@/lib/supabase/server";
import { listBookings, saveBooking } from "@/lib/pickup/store";
import type { PickupBooking } from "@/lib/pickup/types";

export const dynamic = "force-dynamic";

const statuses = ["pending_driver", "assignment_pending", "driver_assigned", "preparing", "en_route", "picked_up", "completed", "cancelled"] as const;

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  await expireAssignments();
  const bookings = (await listBookings()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return Response.json({
    bookings,
    drivers: await adminDrivers(),
    audit: await listAudit(),
    assignmentMinutes: await assignmentMinutes(),
  });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    partnerId?: string;
    status?: PickupBooking["status"];
    reason?: string;
    override?: boolean;
    assignmentMinutes?: number;
  } | null;
  if (typeof body?.assignmentMinutes === "number") {
    const minutes = await saveAssignmentMinutes(body.assignmentMinutes);
    return Response.json({ assignmentMinutes: minutes });
  }
  await expireAssignments();
  const bookings = await listBookings();
  const current = bookings.find((booking) => booking.id === body?.id);
  if (!current) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  if (body?.partnerId) {
    const assigned = await assignDriverByAdmin({
      bookingId: current.id,
      partnerId: body.partnerId,
      adminEmail: gate.access.email,
      reason: body.reason,
      override: body.override,
    });
    if (!assigned.ok) return Response.json({ message: assigned.message }, { status: 422 });
    return Response.json({ booking: assigned.booking });
  }
  const status = body?.status && statuses.includes(body.status as (typeof statuses)[number]) ? body.status : current.status;
  const next: PickupBooking = {
    ...current,
    status,
    driver: status === "pending_driver" || status === "cancelled" ? null : current.driver,
    assignment: status === "pending_driver" || status === "cancelled" ? null : current.assignment,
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
