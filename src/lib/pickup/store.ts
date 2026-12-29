import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import defaults from "@/config/pickup-pricing.json";
import { adminToken, isAdmin } from "@/lib/pickup/admin-auth";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { PickupBooking, PricingConfig } from "./types";

const dataDirPromise = writableDir();
const pricingPath = () => dataDirPromise.then((dir) => path.join(dir, "pickup-pricing.json"));
const bookingsPath = () => dataDirPromise.then((dir) => path.join(dir, "pickup-bookings.json"));
const holdsPath = () => dataDirPromise.then((dir) => path.join(dir, "pickup-holds.json"));

async function writableDir() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    await writeFile(path.join(preferred, ".write-test"), "ok");
    return preferred;
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-pickup");
    await mkdir(fallback, { recursive: true });
    return fallback;
  }
}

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
  const fallback = defaults as PricingConfig;
  try {
    const raw = await readFile(await pricingPath(), "utf8");
    const parsed = JSON.parse(raw) as PricingConfig;
    const hasNewVehicles = parsed.vehicles?.some((vehicle) => vehicle.id === "small");
    if (!hasNewVehicles) {
      return {
        ...fallback,
        ...parsed,
        vehicles: fallback.vehicles,
        assignmentMinutes: parsed.assignmentMinutes ?? fallback.assignmentMinutes ?? 30,
        bookingFeePence: 500,
        airportFeePence: 800,
      };
    }
    return {
      ...fallback,
      ...parsed,
      vehicles: parsed.vehicles.map((vehicle) => {
        const match = fallback.vehicles.find((item) => item.id === vehicle.id);
        return { ...match, ...vehicle, multiplier: vehicle.multiplier || match?.multiplier || 1 };
      }),
      assignmentMinutes: parsed.assignmentMinutes ?? fallback.assignmentMinutes ?? 30,
      bookingFeePence: 500,
      airportFeePence: 800,
    };
  } catch {
    return fallback;
  }
}

export async function writePricing(config: PricingConfig) {
  await queue(async () => {
    await writeFile(await pricingPath(), JSON.stringify(config, null, 2));
  });
}

async function readBookings(): Promise<PickupBooking[]> {
  try {
    const raw = await readFile(await bookingsPath(), "utf8");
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
    await writeFile(await bookingsPath(), JSON.stringify(bookings, null, 2));
  });
  const session = await createSupabaseServer();
  if (session) await session.rpc("save_pickup_booking", { booking_id: booking.id, payload: booking });
  const admin = createServiceClient();
  if (!admin) return;
  await admin.from("pickup_bookings").upsert({ id: booking.id, payload: booking, created_at: booking.createdAt });
}

export async function removeBookingsForEmail(email: string) {
  const normalised = email.trim().toLowerCase();
  await queue(async () => {
    const bookings = (await readBookings()).filter((booking) => booking.passenger.email.trim().toLowerCase() !== normalised);
    await writeFile(await bookingsPath(), JSON.stringify(bookings, null, 2));
  });
}

export async function getBooking(id: string) {
  const stored = await listBookings();
  return stored.find((item) => item.id === id) ?? null;
}

export async function listBookings() {
  const local = await readBookings();
  const session = await createSupabaseServer();
  if (session && (await isAdmin())) {
    const listed = await session.rpc("admin_pickup_trip_rows", { token: adminToken() });
    const rows = typeof listed.data === "string" ? JSON.parse(listed.data) : listed.data;
    if (!listed.error && Array.isArray(rows) && rows.length) {
      const remote = rows as PickupBooking[];
      const merged = new Map<string, PickupBooking>();
      for (const booking of local) merged.set(booking.id, booking);
      for (const booking of remote) merged.set(booking.id, booking);
      return [...merged.values()];
    }
  }
  const sessionRows = session ? await session.from("pickup_bookings").select("payload").order("created_at", { ascending: false }) : null;
  const admin = sessionRows?.data ? null : createServiceClient();
  const remoteQuery = sessionRows?.data ? sessionRows : admin ? await admin.from("pickup_bookings").select("payload").order("created_at", { ascending: false }) : null;
  const data = remoteQuery?.data;
  const error = remoteQuery?.error;
  if (error || !data) return local;
  const remote = data.map((row) => row.payload as PickupBooking);
  const merged = new Map<string, PickupBooking>();
  for (const booking of local) merged.set(booking.id, booking);
  for (const booking of remote) merged.set(booking.id, booking);
  return [...merged.values()];
}

async function readHolds(): Promise<PickupBooking[]> {
  try {
    const raw = await readFile(await holdsPath(), "utf8");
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
    await writeFile(await holdsPath(), JSON.stringify(holds, null, 2));
  });
}

export async function getHold(id: string) {
  const holds = await readHolds();
  return holds.find((item) => item.id === id) ?? null;
}

export async function deleteHold(id: string) {
  await queue(async () => {
    const holds = (await readHolds()).filter((item) => item.id !== id);
    await writeFile(await holdsPath(), JSON.stringify(holds, null, 2));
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
