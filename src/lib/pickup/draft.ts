import type { BookingInput } from "./schema";
import type { RouteQuote } from "./types";

const key = "settlingin.pickup.draft";

export type PickupDraft = BookingInput & {
  quote: RouteQuote;
  vehicleName: string;
  totalPence: number;
};

export function savePickupDraft(draft: PickupDraft) {
  window.sessionStorage.setItem(key, JSON.stringify(draft));
}

export function loadPickupDraft(): PickupDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(key) || "null") as PickupDraft | null;
    if (!parsed?.quote || !parsed.passenger?.email) return null;
    return parsed;
  } catch {
    return null;
  }
}
