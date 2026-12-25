export const assistantStatuses = [
  { value: "searching", label: "Searching for Personal Assistant" },
  { value: "assistant_found", label: "Personal Assistant Found" },
  { value: "awaiting_payment", label: "Awaiting Payment" },
  { value: "booking_confirmed", label: "Booking Confirmed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export type AssistantStatus = (typeof assistantStatuses)[number]["value"];

export function assistantStatusLabel(status: string) {
  return assistantStatuses.find((item) => item.value === status)?.label ?? status.replaceAll("_", " ");
}

export function formatPounds(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

export function splitList(value: string) {
  return value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
}

export function cityMatches(city: string, places: string[]) {
  const needle = city.trim().toLowerCase();
  if (needle.length < 2) return false;
  return places.some((place) => {
    const value = place.trim().toLowerCase();
    return value === needle || value.includes(needle) || needle.includes(value);
  });
}

export function weekdayName(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
}
