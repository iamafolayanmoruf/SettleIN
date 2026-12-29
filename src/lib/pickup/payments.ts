import Stripe from "stripe";
import { broadcastPaidBooking, notifyCustomer } from "./dispatch";
import { sendBookingEmail } from "./email";
import { recordPickupPayment } from "./finance";
import { deleteHold, getBooking, getHold, listBookings, nextBookingReference, nextPaymentReference, saveBooking } from "./store";
import type { PickupBooking } from "./types";

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key, { timeout: 15000, maxNetworkRetries: 1 });
}

export function paymentsReady() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export async function loadPayable(id: string) {
  return (await getBooking(id)) ?? (await getHold(id));
}

export async function markPaid(id: string, sessionId: string | null, method: string | null = null) {
  const current = await loadPayable(id);
  if (!current) return null;
  if (current.status !== "awaiting_payment") return current;
  const existing = await listBookings();
  const paid: PickupBooking = {
    ...current,
    status: "pending_driver",
    paidAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    stripeSessionId: sessionId,
    paymentMethod: method,
    reference: nextBookingReference(existing),
    paymentReference: nextPaymentReference(existing),
    email: null,
  };
  paid.email = await sendBookingEmail(paid);
  await saveBooking(paid);
  await recordPickupPayment(paid);
  await deleteHold(id);
  await notifyCustomer(
    paid,
    "Your Airport Pickup has been successfully booked.",
    "Our Operations Team will assign a professional driver before your scheduled arrival. You will receive your driver's details in the SettlingIn app as soon as a driver has been assigned or accepts your booking.",
  );
  await broadcastPaidBooking(paid);
  return paid;
}
