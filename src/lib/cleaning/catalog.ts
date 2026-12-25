export const cleaningStatuses = [
  { value: "request_submitted", label: "Request Submitted" },
  { value: "searching", label: "Searching for Cleaner" },
  { value: "cleaner_found", label: "Cleaner Found" },
  { value: "awaiting_payment", label: "Awaiting Payment" },
  { value: "payment_confirmed", label: "Payment Confirmed" },
  { value: "booking_confirmed", label: "Booking Confirmed" },
  { value: "cleaner_en_route", label: "Cleaner En Route" },
  { value: "cleaning_in_progress", label: "Cleaning in Progress" },
  { value: "cleaning_completed", label: "Cleaning Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export type CleaningStatus = (typeof cleaningStatuses)[number]["value"];

export const propertyTypes = ["Flat", "Apartment", "House", "Shared House", "Office", "Commercial Property", "Airbnb", "Other"] as const;

export const cleaningTypes = [
  "Regular Cleaning",
  "Deep Cleaning",
  "End of Tenancy Cleaning",
  "Move-in Cleaning",
  "Move-out Cleaning",
  "Office Cleaning",
  "Airbnb Cleaning",
  "Carpet Cleaning",
  "After Builders Cleaning",
  "One-off Cleaning",
] as const;

export const durations = [
  { hours: 1, label: "1 Hour" },
  { hours: 2, label: "2 Hours" },
  { hours: 3, label: "3 Hours" },
  { hours: 4, label: "4 Hours" },
  { hours: 5, label: "5+ Hours" },
] as const;

export const roomCounts = ["1", "2", "3", "4", "5", "6+"] as const;

export const sortOptions = [
  { value: "distance", label: "Distance" },
  { value: "availability", label: "Availability" },
  { value: "rating", label: "Rating" },
  { value: "price", label: "Price" },
  { value: "verified", label: "Verified Status" },
] as const;

export function cleaningStatusLabel(status: string) {
  return cleaningStatuses.find((item) => item.value === status)?.label ?? status;
}

export function durationLabel(hours: number) {
  return durations.find((item) => item.hours === hours)?.label ?? `${hours} Hours`;
}

export function formatPounds(pence: number) {
  return `£${(pence / 100).toFixed(2)}`;
}

export function outwardCode(postcode: string) {
  const compact = postcode.toUpperCase().replace(/\s+/g, "");
  if (compact.length < 5) return compact;
  return compact.slice(0, -3);
}

export function normalisePostcode(postcode: string) {
  const compact = postcode.toUpperCase().replace(/\s+/g, "");
  if (compact.length < 5) return compact;
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

export function validUkPostcode(postcode: string) {
  return /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/.test(postcode.toUpperCase().replace(/\s+/g, " ").trim())
    || /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(postcode.toUpperCase().replace(/\s+/g, ""));
}

export function splitList(value: string) {
  return value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
}

export function coversLocation(input: { city: string; area: string; postcode: string }, cleaner: { cities: string[]; areas: string[]; postcodes: string[] }) {
  const city = input.city.trim().toLowerCase();
  const area = input.area.trim().toLowerCase();
  const outward = outwardCode(input.postcode);
  const postcodes = cleaner.postcodes.map((item) => item.toUpperCase().replace(/\s+/g, ""));
  const cities = cleaner.cities.map((item) => item.toLowerCase());
  const areas = cleaner.areas.map((item) => item.toLowerCase());
  if (postcodes.some((item) => item === input.postcode.toUpperCase().replace(/\s+/g, "") || outwardCode(item) === outward || item === outward)) return 0;
  if (areas.some((item) => item === area || area.includes(item) || item.includes(area))) return 1;
  if (cities.some((item) => item === city || city.includes(item) || item.includes(city))) return 2;
  return null;
}

export function weekdayName(date: string) {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-GB", { weekday: "long" });
}
