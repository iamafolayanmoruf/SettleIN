import type { DriverProfile } from "./types";

const pool: Omit<DriverProfile, "etaMinutes">[] = [
  { name: "Amira Khan", rating: 4.9, model: "Toyota Corolla", registration: "LK24 SIA", phone: "020 7946 0123", initials: "AK" },
  { name: "Daniel Okoye", rating: 4.8, model: "Skoda Superb", registration: "LN23 SET", phone: "020 7946 0123", initials: "DO" },
  { name: "Helen Wright", rating: 5, model: "Volkswagen Touran", registration: "LV22 INN", phone: "020 7946 0123", initials: "HW" },
  { name: "Marcus Reid", rating: 4.9, model: "Mercedes V-Class", registration: "LM24 RDE", phone: "020 7946 0123", initials: "MR" },
];

export function verifiedDrivers() {
  return pool.map((driver) => ({ ...driver, etaMinutes: 15 }));
}

export function assignDriver(bookingId: string, vehicleId: string): DriverProfile {
  const index = [...bookingId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % pool.length;
  const preferred = vehicleId === "van" ? pool[3] : vehicleId === "family" ? pool[2] : vehicleId === "executive" ? pool[1] : pool[index % 2];
  const eta = 12 + (index % 8);
  return { ...preferred, etaMinutes: eta };
}
