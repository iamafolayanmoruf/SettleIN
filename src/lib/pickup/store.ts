import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import defaults from "@/config/pickup-pricing.json";
import type { PickupBooking, PricingConfig } from "./types";

const dataDir = path.join(process.cwd(), "data");
const pricingPath = path.join(dataDir, "pickup-pricing.json");
const bookingsPath = path.join(dataDir, "pickup-bookings.json");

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
