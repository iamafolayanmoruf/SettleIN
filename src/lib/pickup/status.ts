import type { PickupStatus } from "./types";

export function customerPickupStatus(status: string) {
  if (status === "pending_driver" || status === "assignment_pending") return "Waiting for Driver";
  if (status === "driver_assigned") return "Driver Assigned";
  if (status === "preparing") return "Driver Preparing for Pickup";
  if (status === "en_route") return "Trip Started";
  if (status === "picked_up") return "Passenger Picked Up";
  if (status === "completed") return "Trip Completed";
  if (status === "cancelled") return "Cancelled";
  if (status === "awaiting_payment") return "Booking Confirmed";
  return "Booking Confirmed";
}

export function adminPickupStatus(status: string) {
  if (status === "pending_driver" || status === "assignment_pending" || status === "awaiting_payment") return "New";
  if (status === "driver_assigned" || status === "preparing") return "Driver Assigned";
  if (status === "en_route") return "Trip Started";
  if (status === "picked_up") return "In Progress";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return status;
}

export function isOpenPickup(status: PickupStatus | string) {
  return status === "pending_driver" || status === "assignment_pending";
}
