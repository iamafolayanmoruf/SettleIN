import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import defaults from "@/config/pickup-pricing.json";
import type { PickupBooking, PricingConfig } from "./types";

const dataDir = path.join(process.cwd(), "data");
const pricingPath = path.join(dataDir, "pickup-pricing.json");
const bookingsPath = path.join(dataDir, "pickup-bookings.json");
const holdsPath = path.join(dataDir, "pickup-holds.json");

let chain: Promise<unknown> = Promise.resolve();

function queue<T>(task: () => Promise<T>) {
  const run = chain.then(task, task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readPricing(): Promise<PricingConfig> {
  try {
    const raw = await readFile(pricingPath, "utf8");
    return JSON.parse(raw) as PricingConfig;
  } catch {
    return defaults as PricingConfig;
  }
}

export async function writePricing(config: PricingConfig) {
  await queue(async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(pricingPath, JSON.stringify(config, null, 2));
  });
}

async function readBookings(): Promise<PickupBooking[]> {
  try {
    const raw = await readFile(bookingsPath, "utf8");
    return JSON.parse(raw) as PickupBooking[];
  } catch {
    return [];
  }
}

export async function saveBooking(booking: PickupBooking) {
  await queue(async () => {
    const bookings = await readBookings();
    const index = bookings.findIndex((item) => item.id === booking.id);
    if (index >= 0) bookings[index] = booking;
    else bookings.push(booking);
    await mkdir(dataDir, { recursive: true });
    await writeFile(bookingsPath, JSON.stringify(bookings, null, 2));
  });
}

export async function getBooking(id: string) {
  const bookings = await readBookings();
  return bookings.find((item) => item.id === id) ?? null;
}

export async function listBookings() {
  return readBookings();
}

async function readHolds(): Promise<PickupBooking[]> {
  try {
    const raw = await readFile(holdsPath, "utf8");
    return JSON.parse(raw) as PickupBooking[];
  } catch {
    return [];
  }
}

export async function saveHold(booking: PickupBooking) {
  await queue(async () => {
    const holds = await readHolds();
    const index = holds.findIndex((item) => item.id === booking.id);
    if (index >= 0) holds[index] = booking;
    else holds.push(booking);
    await mkdir(dataDir, { recursive: true });
    await writeFile(holdsPath, JSON.stringify(holds, null, 2));
  });
}

export async function getHold(id: string) {
  const holds = await readHolds();
  return holds.find((item) => item.id === id) ?? null;
}

export async function deleteHold(id: string) {
  await queue(async () => {
    const holds = (await readHolds()).filter((item) => item.id !== id);
    await mkdir(dataDir, { recursive: true });
    await writeFile(holdsPath, JSON.stringify(holds, null, 2));
  });
}

export function nextBookingReference(bookings: PickupBooking[], date = new Date()) {
  const year = date.getFullYear();
  const pattern = new RegExp(`^SIN-${year}-(\\d+)$`);
  const max = bookings.reduce((highest, booking) => {
    const match = booking.reference?.match(pattern);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `SIN-${year}-${String(max + 1).padStart(6, "0")}`;
}

export function nextPaymentReference(bookings: PickupBooking[], date = new Date()) {
  const year = date.getFullYear();
  const pattern = new RegExp(`^PAY-${year}-(\\d+)$`);
  const max = bookings.reduce((highest, booking) => {
    const match = booking.paymentReference?.match(pattern);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 100000);
  return `PAY-${year}-${String(max + 1).padStart(6, "0")}`;
}
