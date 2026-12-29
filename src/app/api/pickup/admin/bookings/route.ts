import { hasPermission, requirePermission } from "@/lib/admin/permissions";
import { clientDevice, clientIp, writeAudit } from "@/lib/admin/audit";
import { adminToken } from "@/lib/pickup/admin-auth";
import { adminDrivers, assignDriverByAdmin, expireAssignments, listAudit, logPickupAudit, saveAssignmentMinutes } from "@/lib/pickup/assignment";
import { assignmentMinutes, notifyCustomer, notifyDriver } from "@/lib/pickup/dispatch";
import { createSupabaseServer } from "@/lib/supabase/server";
import { markPickupCancelled, settleCompletedPickup } from "@/lib/pickup/finance";
import { listBookings, saveBooking } from "@/lib/pickup/store";
import type { PickupBooking } from "@/lib/pickup/types";
import { withLiveDriverBadge } from "@/lib/pickup/verification";

export const dynamic = "force-dynamic";

const statuses = ["pending_driver", "assignment_pending", "driver_assigned", "preparing", "en_route", "picked_up", "completed", "cancelled"] as const;

async function closeRequest(booking: PickupBooking) {
  const supabase = await createSupabaseServer();
  const token = adminToken();
  if (supabase && token) await supabase.rpc("remember_admin_token", { token });
  if (supabase) await supabase.rpc("close_service_request", { request_id: booking.id, token });
}

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  await expireAssignments();
  const { quoteFinance } = await import("@/lib/pickup/finance");
  const bookings = await Promise.all((await listBookings()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(async (booking) => ({
    ...booking,
    finance: booking.status === "completed" ? (booking.finance ?? quoteFinance(booking)) : booking.finance,
    driver: await withLiveDriverBadge(booking.driver),
  })));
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
    action?: "cancel" | "complete";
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
    const alreadyAssigned = Boolean(current.driver?.partnerId || current.assignment?.partnerId);
    const needed = alreadyAssigned ? "pickup.reassign" : "pickup.assign";
    if (!gate.access.super && !hasPermission(gate.access.permissions, [needed, "partners.assign_drivers"])) {
      return Response.json({ message: "Your role cannot do that." }, { status: 403 });
    }
    const assigned = await assignDriverByAdmin({
      bookingId: current.id,
      partnerId: body.partnerId,
      adminEmail: gate.access.email,
      reason: body.reason,
      override: body.override,
    });
    if (!assigned.ok) return Response.json({ message: assigned.message }, { status: 422 });
    await writeAudit({ admin: gate.access.email || "admin", role: gate.access.roleLabel, action: alreadyAssigned ? "Driver Reassigned" : "Driver Assigned", target: current.reference, ip: clientIp(request), device: clientDevice(request), status: "ok" });
    return Response.json({ booking: assigned.booking, sms: assigned.sms });
  }
  if (body?.action === "cancel" || body?.status === "cancelled") {
    if (!gate.access.super && !hasPermission(gate.access.permissions, "pickup.cancel")) return Response.json({ message: "Your role cannot do that." }, { status: 403 });
    if (current.status === "completed") return Response.json({ message: "A completed booking cannot be cancelled." }, { status: 422 });
    const next = await markPickupCancelled(current, body.reason || "Admin cancelled the booking.", gate.access.email || "Administrator");
    await notifyCustomer(next, "Your airport pickup was cancelled", `Booking ${next.reference} has been cancelled. Open the SettlingIn app if you need help with a new pickup.`);
    const driverId = current.driver?.partnerId || current.assignment?.partnerId;
    if (driverId) await notifyDriver(driverId, "Airport pickup cancelled", `Booking ${current.reference} has been cancelled by the SettlingIn team.`);
    await logPickupAudit(next, "Cancelled", current.driver?.name || current.assignment?.name || "", gate.access.email, next.cancelReason || "Admin cancelled the booking.");
    await writeAudit({ admin: gate.access.email || "admin", role: gate.access.roleLabel, action: "Booking Cancelled", target: current.reference, ip: clientIp(request), device: clientDevice(request), status: "ok" });
    await closeRequest(next);
    return Response.json({ booking: next });
  }
  if (body?.action === "complete" || body?.status === "completed") {
    if (current.status === "cancelled") return Response.json({ message: "A cancelled booking cannot be marked completed." }, { status: 422 });
    const now = new Date().toISOString();
    const next: PickupBooking = {
      ...current,
      status: "completed",
      closedByAdmin: true,
      tripCompletedAt: current.tripCompletedAt || now,
      driverCompletedAt: current.driverCompletedAt || now,
      memberConfirmedAt: current.memberConfirmedAt || now,
    };
    await saveBooking(next);
    const settled = await settleCompletedPickup(next.id, gate.access.email || "Administrator");
    await logPickupAudit(next, "Override", current.driver?.name || "", gate.access.email, body.reason || "Admin marked the booking completed.");
    await closeRequest(settled ?? next);
    return Response.json({ booking: settled ?? next });
  }
  const status = body?.status && statuses.includes(body.status as (typeof statuses)[number]) ? body.status : current.status;
  const next: PickupBooking = {
    ...current,
    status,
    driver: status === "pending_driver" ? null : current.driver,
    assignment: status === "pending_driver" ? null : current.assignment,
  };
  await saveBooking(next);
  return Response.json({ booking: next });
}
