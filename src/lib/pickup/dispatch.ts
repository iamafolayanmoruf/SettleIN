import { sendSettlingInMail } from "@/lib/mail/send";
import { saveAccountNotice } from "@/lib/notifications/save";
import { createServiceClient } from "@/lib/supabase/server";
import { pickupAdminClient } from "./admin-client";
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

async function driverEmail(partnerId: string) {
  const service = createServiceClient();
  if (service) {
    const user = await service.auth.admin.getUserById(partnerId);
    if (user.data.user?.email) return user.data.user.email;
  }
  const client = await pickupAdminClient();
  if (!client) return "";
  const { data } = await client.from("partner_applications").select("payload").eq("user_id", partnerId).maybeSingle();
  const payload = (data?.payload ?? {}) as { personal?: { email?: string } };
  return payload.personal?.email?.trim() || "";
}

export async function notifyDriver(partnerId: string, subject: string, body: string, href = "/dashboard/requests") {
  const admin = await pickupAdminClient();
  if (!admin || !partnerId) return;
  await saveAccountNotice(admin, { accountId: partnerId, title: subject, body, category: "Airport pickup", href });
  const email = await driverEmail(partnerId);
  if (email) {
    await sendSettlingInMail({
      to: email,
      subject,
      html: `<p>${escapeHtml(body)}</p>`,
      text: body,
    });
  }
}

export async function notifyDriverSms(partnerId: string, phone: string, body: string) {
  const client = await pickupAdminClient();
  if (!client || !partnerId) return { sent: false as const, reason: "SMS could not be checked." };
  const { data } = await client.from("profiles").select("partner_sms, phone").eq("id", partnerId).maybeSingle();
  if (!data?.partner_sms) return { sent: false as const, reason: "SMS is off for this driver." };
  const to = (phone || String(data.phone || "")).trim();
  const account = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!account || !token || !from || !to) return { sent: false as const, reason: "SMS is enabled for this driver, and no SMS provider is connected." };
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${account}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${account}:${token}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return response?.ok ? { sent: true as const, reason: "" } : { sent: false as const, reason: "The SMS could not be sent." };
}

export async function eligibleDrivers() {
  const admin = await pickupAdminClient();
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
  const admin = await pickupAdminClient();
  if (admin) {
    const { data } = await admin.from("pickup_settings").select("assignment_minutes").eq("id", "default").maybeSingle();
    if (data?.assignment_minutes) return Number(data.assignment_minutes);
  }
  return pricing.assignmentMinutes ?? 30;
}

export async function sendDriverAssignedEmail(booking: PickupBooking) {
  const driverName = booking.driver?.name || "Your driver";
  const verified = booking.driver?.verified === true;
  const status = verified ? "Verified Partner" : "Not verified";
  await sendSettlingInMail({
    to: booking.passenger.email,
    subject: "Your Airport Pickup Driver Has Been Assigned",
    html: `<p>A driver has been assigned to booking ${escapeHtml(booking.reference)}.</p><p>Driver: ${escapeHtml(driverName)}${verified ? " Verified Partner" : ""}</p><p>Verification status: ${escapeHtml(status)}</p><p>Open the SettlingIn app to view the full driver profile and booking details.</p>`,
    text: `A driver has been assigned to booking ${booking.reference}. Driver: ${driverName}${verified ? " Verified Partner" : ""}. Verification status: ${status}. Open the SettlingIn app to view the full driver profile and booking details.`,
  });
}
