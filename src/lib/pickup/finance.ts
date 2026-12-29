import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pickupAdminClient } from "./admin-client";
import { addonTotal } from "./pricing";
import { getBooking, readPricing, saveBooking } from "./store";
import {
  PICKUP_AIRPORT_FEE_PENCE,
  PICKUP_BASE_FARE_PENCE,
  PICKUP_COMMISSION_BPS,
  type PickupBooking,
  type PickupFinance,
  type PickupFinanceEvent,
} from "./types";

const eventsPath = () => path.join(process.cwd(), "data", "pickup-finance-events.json");

function fareOf(booking: PickupBooking) {
  return booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId);
}

export function bookingFeePence(booking: PickupBooking) {
  const fare = fareOf(booking);
  if (typeof fare?.bookingPence === "number") return fare.bookingPence;
  return 0;
}

export function quoteFinance(booking: PickupBooking, extras?: Partial<PickupFinance>): PickupFinance {
  const fare = fareOf(booking);
  const bookingFee = bookingFeePence(booking);
  const customerTotal = booking.totalPence;
  const settled = booking.status === "completed" && Boolean(booking.paidAt);
  const driverGross = settled ? Math.max(0, customerTotal - bookingFee) : 0;
  const commission = settled ? Math.round(driverGross * (PICKUP_COMMISSION_BPS / 10000)) : 0;
  const driverEarnings = settled ? driverGross - commission : 0;
  const tipPence = extras?.tipPence ?? booking.finance?.tipPence ?? 0;
  return {
    customerTotalPence: customerTotal,
    basePence: fare?.basePence ?? PICKUP_BASE_FARE_PENCE,
    distancePence: fare?.distancePence ?? 0,
    airportFeePence: fare?.airportPence ?? PICKUP_AIRPORT_FEE_PENCE,
    bookingFeePence: bookingFee || (fare?.bookingPence ?? 0),
    addonPence: Math.max(0, customerTotal - (fare?.farePence ?? customerTotal)),
    driverGrossPence: driverGross,
    commissionPence: commission,
    driverEarningsPence: driverEarnings,
    tipPence,
    profitPence: settled ? customerTotal - driverEarnings : 0,
    paymentStatus: booking.paidAt ? "Paid" : "Awaiting payment",
    payoutStatus: extras?.payoutStatus ?? booking.finance?.payoutStatus ?? (settled ? "pending" : ""),
    payoutDate: extras?.payoutDate ?? booking.finance?.payoutDate ?? null,
    payoutReference: extras?.payoutReference ?? booking.finance?.payoutReference ?? "",
    refundStatus: extras?.refundStatus ?? booking.finance?.refundStatus ?? "",
    settledAt: extras?.settledAt ?? booking.finance?.settledAt ?? (settled ? booking.tripCompletedAt || booking.driverCompletedAt || null : null),
  };
}

export function customerBookingView(booking: PickupBooking): PickupBooking {
  const rest = { ...booking };
  delete rest.finance;
  return rest;
}

export function driverBookingView(booking: PickupBooking): PickupBooking {
  const finance = booking.finance ? driverFinanceView(booking.finance) : undefined;
  return { ...booking, finance };
}

export function driverFinanceView(finance: PickupFinance) {
  return {
    customerTotalPence: 0,
    basePence: 0,
    distancePence: 0,
    airportFeePence: 0,
    bookingFeePence: 0,
    addonPence: 0,
    driverGrossPence: finance.driverGrossPence,
    commissionPence: finance.commissionPence,
    driverEarningsPence: finance.driverEarningsPence,
    tipPence: finance.tipPence,
    profitPence: 0,
    paymentStatus: finance.paymentStatus,
    payoutStatus: finance.payoutStatus,
    payoutDate: finance.payoutDate,
    payoutReference: finance.payoutReference,
    refundStatus: "",
    settledAt: finance.settledAt,
  } satisfies PickupFinance;
}

async function readLocalEvents(): Promise<PickupFinanceEvent[]> {
  try {
    return JSON.parse(await readFile(eventsPath(), "utf8")) as PickupFinanceEvent[];
  } catch {
    return [];
  }
}

export async function recordFinanceEvent(event: Omit<PickupFinanceEvent, "id" | "at"> & { at?: string }) {
  const row: PickupFinanceEvent = {
    ...event,
    id: `${event.bookingId}-${event.kind}-${Date.now()}`,
    at: event.at || new Date().toISOString(),
  };
  try {
    await mkdir(path.dirname(eventsPath()), { recursive: true });
    const events = await readLocalEvents();
    events.unshift(row);
    await writeFile(eventsPath(), JSON.stringify(events.slice(0, 2000), null, 2));
  } catch {
    // Local audit storage is optional when the database write succeeds.
  }
  const admin = await pickupAdminClient();
  if (!admin) return row;
  await admin.rpc("record_pickup_finance_event", {
    booking_id: row.bookingId,
    reference: row.reference,
    kind: row.kind,
    user_id: row.userId,
    driver_id: row.driverId,
    transaction_reference: row.transactionReference,
    amount_pence: row.amountPence,
  });
  return row;
}

export async function listFinanceEvents() {
  const admin = await pickupAdminClient();
  if (admin) {
    const listed = await admin.rpc("list_pickup_finance_events");
    if (!listed.error && Array.isArray(listed.data)) return listed.data as PickupFinanceEvent[];
    if (!listed.error && typeof listed.data === "string") {
      try {
        return JSON.parse(listed.data) as PickupFinanceEvent[];
      } catch {
        // Fall through to the local audit file.
      }
    }
  }
  return readLocalEvents();
}

async function writeEarning(booking: PickupBooking, finance: PickupFinance) {
  const partnerId = booking.driver?.partnerId;
  if (!partnerId) return;
  const admin = await pickupAdminClient();
  if (!admin) return;
  await admin.rpc("record_pickup_earning", {
    booking_id: booking.id,
    partner: partnerId,
    amount_pence: finance.driverEarningsPence + finance.tipPence,
    gross_pence: finance.driverGrossPence,
    commission_pence: finance.commissionPence,
    tip_pence: finance.tipPence,
  });
}

export async function recordPickupPayment(booking: PickupBooking) {
  const finance = quoteFinance(booking);
  await recordFinanceEvent({
    bookingId: booking.id,
    reference: booking.reference,
    kind: "payment_received",
    userId: booking.passenger.email,
    driverId: "",
    transactionReference: booking.paymentReference,
    amountPence: booking.totalPence,
  });
  if (finance.bookingFeePence > 0) {
    await recordFinanceEvent({
      bookingId: booking.id,
      reference: booking.reference,
      kind: "booking_fee_collected",
      userId: booking.passenger.email,
      driverId: "",
      transactionReference: booking.paymentReference,
      amountPence: finance.bookingFeePence,
    });
  }
}

export async function settleCompletedPickup(bookingId: string, actor = "") {
  const booking = await getBooking(bookingId);
  if (!booking || booking.status !== "completed" || !booking.paidAt) return booking;
  if (booking.finance?.settledAt && booking.finance.driverEarningsPence > 0) return booking;
  const finance = quoteFinance(booking, { settledAt: new Date().toISOString(), payoutStatus: "pending" });
  const next = { ...booking, finance };
  await saveBooking(next);
  await writeEarning(next, finance);
  await recordFinanceEvent({
    bookingId: next.id,
    reference: next.reference,
    kind: "commission_calculated",
    userId: actor || next.passenger.email,
    driverId: next.driver?.partnerId || "",
    transactionReference: next.paymentReference,
    amountPence: finance.commissionPence,
  });
  await recordFinanceEvent({
    bookingId: next.id,
    reference: next.reference,
    kind: "driver_earnings_calculated",
    userId: actor || next.passenger.email,
    driverId: next.driver?.partnerId || "",
    transactionReference: next.paymentReference,
    amountPence: finance.driverEarningsPence,
  });
  return next;
}

export async function addPickupTip(bookingId: string, tipPence: number) {
  const booking = await getBooking(bookingId);
  if (!booking || booking.status !== "completed") return booking;
  const settled = booking.finance?.settledAt ? booking : await settleCompletedPickup(bookingId);
  if (!settled) return booking;
  const tip = Math.max(0, Math.round(tipPence));
  if (tip <= 0 || (settled.finance?.tipPence ?? 0) >= tip) return settled;
  const finance = quoteFinance(settled, { ...settled.finance, tipPence: tip, settledAt: settled.finance?.settledAt || new Date().toISOString() });
  const next = { ...settled, finance };
  await saveBooking(next);
  await writeEarning(next, finance);
  await recordFinanceEvent({
    bookingId: next.id,
    reference: next.reference,
    kind: "tip_added",
    userId: next.passenger.email,
    driverId: next.driver?.partnerId || "",
    transactionReference: next.paymentReference,
    amountPence: tip,
  });
  return next;
}

export async function markPickupCancelled(booking: PickupBooking, reason: string, actor: string) {
  const next: PickupBooking = {
    ...booking,
    status: "cancelled",
    assignment: null,
    cancelledAt: new Date().toISOString(),
    cancelReason: reason,
    cancelledBy: actor,
    finance: booking.finance ? { ...booking.finance, payoutStatus: "", driverEarningsPence: 0, commissionPence: 0, profitPence: 0 } : booking.finance,
  };
  await saveBooking(next);
  return next;
}

export async function adminFinanceRecords() {
  const { listBookings } = await import("./store");
  const pricing = await readPricing();
  const bookings = await listBookings();
  return bookings
    .filter((booking) => booking.paidAt || booking.status === "cancelled" || booking.status === "completed")
    .map((booking) => {
      const finance = booking.status === "completed" ? (booking.finance ?? quoteFinance(booking)) : quoteFinance({ ...booking, status: booking.status === "cancelled" ? "cancelled" : booking.status });
      const addonPence = addonTotal(pricing, booking.addonIds);
      return {
        bookingId: booking.id,
        reference: booking.reference,
        customer: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim(),
        email: booking.passenger.email,
        driver: booking.driver?.name || booking.assignment?.name || "",
        driverId: booking.driver?.partnerId || "",
        date: booking.flight.arrivalDate,
        paidAt: booking.paidAt,
        status: booking.status,
        customerTotalPence: booking.totalPence,
        basePence: finance.basePence,
        distancePence: finance.distancePence,
        airportFeePence: finance.airportFeePence,
        bookingFeePence: finance.bookingFeePence,
        addonPence,
        commissionPence: booking.status === "completed" ? finance.commissionPence : 0,
        driverEarningsPence: booking.status === "completed" ? finance.driverEarningsPence : 0,
        tipPence: finance.tipPence,
        profitPence: booking.status === "completed" ? finance.profitPence : 0,
        paymentStatus: booking.paidAt ? "Paid" : "Awaiting payment",
        payoutStatus: booking.status === "completed" ? finance.payoutStatus || "pending" : "",
        refundStatus: finance.refundStatus,
        paymentReference: booking.paymentReference,
      };
    });
}
