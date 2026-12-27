import { sendSettlingInMail } from "@/lib/mail/send";
import { saveAccountNotice } from "@/lib/notifications/save";
import { createServiceClient } from "@/lib/supabase/server";
import { readPricing } from "./store";
import type { PickupBooking } from "./types";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

async function riderId(booking: PickupBooking) {
  const admin = createServiceClient();
  if (!admin) return null;
  const { data } = await admin.from("service_requests").select("user_id").eq("id", booking.id).maybeSingle();
  if (data?.user_id) return data.user_id as string;
  const users = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  return users.data.users.find((user) => user.email?.toLowerCase() === booking.passenger.email.toLowerCase())?.id ?? null;
}

export async function notifyCustomer(booking: PickupBooking, subject: string, body: string) {
  const admin = createServiceClient();
  const accountId = await riderId(booking);
  if (admin && accountId) {
    await saveAccountNotice(admin, {
      accountId,
      title: subject,
      body,
      category: "Airport pickup",
      href: `/airport-pickup/confirmation/${booking.id}`,
    });
  }
  await sendSettlingInMail({
    to: booking.passenger.email,
    subject,
    html: `<p>${escapeHtml(body)}</p><p>Open the SettlingIn app to view your booking.</p>`,
    text: `${body} Open the SettlingIn app to view your booking.`,
  });
}

export async function notifyDriver(partnerId: string, subject: string, body: string, href = "/dashboard/requests") {
  const admin = createServiceClient();
  if (!admin || !partnerId) return;
  await saveAccountNotice(admin, { accountId: partnerId, title: subject, body, category: "Airport pickup", href });
  const user = await admin.auth.admin.getUserById(partnerId);
  const email = user.data.user?.email;
  if (email) {
    await sendSettlingInMail({
      to: email,
      subject,
      html: `<p>${escapeHtml(body)}</p>`,
      text: body,
    });
  }
}

export async function eligibleDrivers() {
  const admin = createServiceClient();
  if (!admin) return [] as { id: string; name: string; phone: string; online: boolean; sms: boolean }[];
  const { data } = await admin
    .from("profiles")
    .select("id, first_name, last_name, phone, partner_online, partner_sms, partner_role, verification_status, account_type")
    .eq("account_type", "partner")
    .eq("verification_status", "approved");
  const busy = new Set<string>();
  const bookings = await admin.from("pickup_bookings").select("payload");
  for (const row of bookings.data ?? []) {
    const payload = row.payload as PickupBooking;
    if (payload.driver?.partnerId && (payload.status === "en_route" || payload.status === "picked_up")) busy.add(payload.driver.partnerId);
  }
  return (data ?? [])
    .filter((profile) => {
      const role = `${profile.partner_role || ""}`.toLowerCase();
      return role.includes("driver") || role.includes("pickup") || role === "drivers";
    })
    .map((profile) => ({
      id: profile.id as string,
      name: `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || "Driver",
      phone: String(profile.phone || ""),
      online: Boolean(profile.partner_online) && !busy.has(profile.id as string),
      sms: Boolean(profile.partner_sms),
    }));
}

export async function broadcastPaidBooking(booking: PickupBooking) {
  const admin = createServiceClient();
  if (admin) {
    await admin.rpc("notify_admins", {
      kind: "pickup",
      title: "New airport pickup request",
      body: booking.reference,
      href: "/admin/pickups",
      request_id: booking.id,
    });
    await admin.from("pickup_assignment_audit").insert({
      booking_id: booking.id,
      reference: booking.reference,
      driver_name: "",
      admin_email: "",
      action: "Broadcast",
      reason: "Paid booking added to the New Airport Pickup Requests queue.",
    });
  }
  const drivers = (await eligibleDrivers()).filter((driver) => driver.online);
  const subject = "New Airport Pickup Available";
  const body = "A new airport pickup request is available. Open the SettlingIn Driver App to review and accept the booking.";
  for (const driver of drivers) {
    await notifyDriver(driver.id, subject, body);
  }
}

export async function assignmentMinutes() {
  const pricing = await readPricing();
  const admin = createServiceClient();
  if (admin) {
    const { data } = await admin.from("pickup_settings").select("assignment_minutes").eq("id", "default").maybeSingle();
    if (data?.assignment_minutes) return Number(data.assignment_minutes);
  }
  return pricing.assignmentMinutes ?? 30;
}

export async function sendDriverAssignedEmail(booking: PickupBooking) {
  await sendSettlingInMail({
    to: booking.passenger.email,
    subject: "Your Airport Pickup Driver Has Been Assigned",
    html: `<p>A driver has been assigned to booking ${escapeHtml(booking.reference)}.</p><p>Open the SettlingIn app to view your driver's details and booking information.</p>`,
    text: `A driver has been assigned to booking ${booking.reference}. Open the SettlingIn app to view your driver's details and booking information.`,
  });
}
