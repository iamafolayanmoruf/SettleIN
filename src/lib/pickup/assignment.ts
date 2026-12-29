import { pickupAdminClient } from "./admin-client";
import { listAdminPickupDrivers } from "./admin-drivers";
import { assignmentMinutes, eligibleDrivers, notifyCustomer, notifyDriver, notifyDriverSms, sendDriverAssignedEmail } from "./dispatch";
import { getBooking, saveBooking } from "./store";
import { withLiveDriverBadge } from "./verification";
import type { DriverProfile, PickupAuditEntry, PickupBooking } from "./types";

export async function expireAssignments() {
  const admin = await pickupAdminClient();
  if (admin) await admin.rpc("expire_pickup_assignments");
}

export async function listAudit(): Promise<PickupAuditEntry[]> {
  const admin = await pickupAdminClient();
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

export async function logPickupAudit(booking: PickupBooking, action: PickupAuditEntry["action"], driverName: string, adminEmail: string, reason: string) {
  const admin = await pickupAdminClient();
  if (!admin) return;
  const inserted = await admin.from("pickup_assignment_audit").insert({
    booking_id: booking.id,
    reference: booking.reference,
    driver_name: driverName,
    admin_email: adminEmail,
    action,
    reason,
  });
  if (!inserted.error) return;
  await admin.rpc("admin_log_pickup_assignment", {
    booking_id: booking.id,
    reference: booking.reference,
    driver_name: driverName,
    admin_email: adminEmail,
    action,
    reason,
  });
}

export async function adminDrivers() {
  const drivers = await listAdminPickupDrivers();
  if (drivers.length) return drivers;
  const fallback = await eligibleDrivers();
  return fallback.map((driver) => ({
    partnerId: driver.id,
    name: driver.name,
    phone: driver.phone,
    email: "",
    sms: driver.sms,
    status: driver.online ? "Available" as const : "Offline" as const,
    rating: 5,
    model: "Car",
    registration: "",
    vehicleSize: "small" as const,
    vehicleLabel: "Small Vehicle",
    city: "",
    photoUrl: "",
    initials: driver.name.slice(0, 1).toUpperCase(),
    lat: null,
    lng: null,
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
  const drivers = await adminDrivers();
  const driver = drivers.find((item) => item.partnerId === input.partnerId);
  if (!driver) return { ok: false as const, message: "Choose an active partner driver." };
  const previous = booking.driver?.name || booking.assignment?.name || "";
  const minutes = await assignmentMinutes();
  const expiresAt = new Date(Date.now() + minutes * 60_000).toISOString();
  const next: PickupBooking = {
    ...booking,
    status: "assignment_pending",
    driver: null,
    assignment: {
      partnerId: driver.partnerId,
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
  const assignmentNote = "An administrator assigned you an airport pickup. Open the SettlingIn Driver App to accept or decline the assignment.";
  await notifyDriver(driver.partnerId, "Airport pickup assignment", assignmentNote);
  const sms = await notifyDriverSms(driver.partnerId, driver.phone, assignmentNote);
  const smsNote = driver.sms ? (sms.sent ? " SMS sent." : ` ${sms.reason}`) : "";
  await logPickupAudit(next, previous ? "Reassigned" : "Assigned", driver.name, input.adminEmail, `${input.reason || "Admin assignment"}.${smsNote}`.trim());
  if (input.override) await logPickupAudit(next, "Override", driver.name, input.adminEmail, input.reason || "Administrator override after trip start.");
  return { ok: true as const, booking: next, sms };
}

export async function saveAssignmentMinutes(minutes: number) {
  const admin = await pickupAdminClient();
  const value = Math.max(5, Math.min(240, Math.round(minutes)));
  if (admin) {
    await admin.from("pickup_settings").upsert({ id: "default", assignment_minutes: value, updated_at: new Date().toISOString() });
  }
  return value;
}

export async function afterDriverAccepted(bookingId: string) {
  const booking = await getBooking(bookingId);
  if (!booking?.driver) return;
  const driver = (await withLiveDriverBadge(booking.driver)) ?? booking.driver;
  const current = { ...booking, driver };
  await notifyCustomer(
    current,
    "Your airport pickup driver has been assigned.",
    `Great news! Your Airport Pickup driver has been assigned. Driver: ${driver.name}${driver.verified ? " Verified Partner" : ""}. Tap here to view your driver's details and booking information.`,
  );
  await sendDriverAssignedEmail(current);
}

export function driverFromProfile(driver: DriverProfile) {
  return driver;
}
