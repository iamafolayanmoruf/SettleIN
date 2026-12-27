import { createServiceClient } from "@/lib/supabase/server";
import { assignmentMinutes, eligibleDrivers, notifyCustomer, notifyDriver, sendDriverAssignedEmail } from "./dispatch";
import { getBooking, saveBooking } from "./store";
import type { DriverProfile, PickupAuditEntry, PickupBooking } from "./types";

export async function expireAssignments() {
  const admin = createServiceClient();
  if (admin) await admin.rpc("expire_pickup_assignments");
}

export async function listAudit(): Promise<PickupAuditEntry[]> {
  const admin = createServiceClient();
  if (!admin) return [];
  const { data } = await admin.from("pickup_assignment_audit").select("*").order("created_at", { ascending: false }).limit(200);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    bookingId: String(row.booking_id),
    reference: String(row.reference || ""),
    driverName: String(row.driver_name || ""),
    adminEmail: String(row.admin_email || ""),
    action: row.action as PickupAuditEntry["action"],
    reason: String(row.reason || ""),
    createdAt: String(row.created_at),
  }));
}

async function log(booking: PickupBooking, action: PickupAuditEntry["action"], driverName: string, adminEmail: string, reason: string) {
  const admin = createServiceClient();
  if (!admin) return;
  await admin.from("pickup_assignment_audit").insert({
    booking_id: booking.id,
    reference: booking.reference,
    driver_name: driverName,
    admin_email: adminEmail,
    action,
    reason,
  });
}

export async function adminDrivers() {
  const drivers = await eligibleDrivers();
  return drivers.map((driver) => ({
    partnerId: driver.id,
    name: driver.name,
    phone: driver.phone,
    online: driver.online,
    rating: 5,
    model: "Car",
    registration: "",
    initials: driver.name.slice(0, 1).toUpperCase(),
    etaMinutes: 15,
  }));
}

export async function assignDriverByAdmin(input: {
  bookingId: string;
  partnerId: string;
  adminEmail: string;
  reason?: string;
  override?: boolean;
}) {
  await expireAssignments();
  const booking = await getBooking(input.bookingId);
  if (!booking) return { ok: false as const, message: "That booking could not be found." };
  if (booking.status === "en_route" || booking.status === "picked_up" || booking.status === "completed") {
    if (!input.override) return { ok: false as const, message: "This assignment is locked because the trip has started." };
  }
  if (booking.status === "cancelled" || booking.status === "awaiting_payment") {
    return { ok: false as const, message: "This booking cannot be assigned yet." };
  }
  const drivers = await eligibleDrivers();
  const driver = drivers.find((item) => item.id === input.partnerId);
  if (!driver) return { ok: false as const, message: "Choose an active partner driver." };
  const previous = booking.driver?.name || booking.assignment?.name || "";
  const minutes = await assignmentMinutes();
  const expiresAt = new Date(Date.now() + minutes * 60_000).toISOString();
  const next: PickupBooking = {
    ...booking,
    status: "assignment_pending",
    driver: null,
    assignment: {
      partnerId: driver.id,
      name: driver.name,
      assignedAt: new Date().toISOString(),
      expiresAt,
      assignedBy: "admin",
      adminEmail: input.adminEmail,
    },
  };
  await saveBooking(next);
  if (booking.driver?.partnerId) {
    await notifyDriver(booking.driver.partnerId, "Airport pickup reassigned", "This booking has been reassigned. It is no longer on your assigned jobs.");
  }
  await notifyDriver(
    driver.id,
    "Airport pickup assignment",
    "An administrator assigned you an airport pickup. Open the SettlingIn Driver App to accept or decline the assignment.",
  );
  await log(next, previous ? "Reassigned" : "Assigned", driver.name, input.adminEmail, input.reason || "");
  if (input.override) await log(next, "Override", driver.name, input.adminEmail, input.reason || "Administrator override after trip start.");
  return { ok: true as const, booking: next };
}

export async function saveAssignmentMinutes(minutes: number) {
  const admin = createServiceClient();
  const value = Math.max(5, Math.min(240, Math.round(minutes)));
  if (admin) {
    await admin.from("pickup_settings").upsert({ id: "default", assignment_minutes: value, updated_at: new Date().toISOString() });
  }
  return value;
}

export async function afterDriverAccepted(bookingId: string) {
  const booking = await getBooking(bookingId);
  if (!booking?.driver) return;
  await notifyCustomer(
    booking,
    "Your airport pickup driver has been assigned.",
    "Great news! Your Airport Pickup driver has been assigned. Tap here to view your driver's details and booking information.",
  );
  await sendDriverAssignedEmail(booking);
}

export function driverFromProfile(driver: DriverProfile) {
  return driver;
}
