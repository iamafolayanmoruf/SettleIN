import Stripe from "stripe";
import { assignDriver } from "./drivers";
import { getBooking, saveBooking } from "./store";
import type { PickupBooking } from "./types";

export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

export function paymentsReady() {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export async function markPaid(id: string, sessionId: string | null) {
  const current = await getBooking(id);
  if (!current) return null;
  if (current.status !== "awaiting_payment") return current;
  const next: PickupBooking = {
    ...current,
    status: "pending_driver",
    paidAt: new Date().toISOString(),
    stripeSessionId: sessionId,
  };
  await saveBooking(next);
  return next;
}

export async function refreshBooking(id: string) {
  const current = await getBooking(id);
  if (!current) return null;
  if (current.status === "pending_driver" && current.paidAt && Date.now() - Date.parse(current.paidAt) > 7000 && !current.driver) {
    const next: PickupBooking = { ...current, status: "driver_assigned", driver: assignDriver(current.id, current.vehicleId) };
    await saveBooking(next);
    return next;
  }
  return current;
}
