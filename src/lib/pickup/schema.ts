import { z } from "zod";
import { departureCountries, isDepartureCountry } from "./countries";

export const quoteInputSchema = z.object({
  airportId: z.string().min(1),
  airportOther: z.string().trim().max(80).optional().default(""),
  destinationId: z.string().min(3),
  arrivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  arrivalTime: z.string().regex(/^\d{2}:\d{2}$/),
  passengers: z.number().int().min(1).max(8),
  largeBags: z.number().int().min(0).max(12),
  cabinBags: z.number().int().min(0).max(12),
  promoCode: z.string().trim().max(32).optional().default(""),
});

export const bookingInputSchema = quoteInputSchema.extend({
  vehicleId: z.string().min(1),
  addonIds: z.array(z.string()).max(12),
  passenger: z.object({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().min(8).max(24),
  }),
  departureCountry: z.string().trim().refine(isDepartureCountry, "Choose the country you are flying from."),
  airline: z.string().trim().max(60).optional().default(""),
  flightNumber: z.string().trim().max(12).optional().default(""),
  childSeat: z.boolean(),
  assistance: z.boolean(),
  notes: z.string().trim().max(500).optional().default(""),
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;
export type BookingInput = z.infer<typeof bookingInputSchema>;

export function prepareBookingDraft(input: unknown) {
  if (!input || typeof input !== "object") return input;
  const draft = { ...(input as Record<string, unknown>) };
  if (typeof draft.arrivalTime === "string") {
    const match = draft.arrivalTime.match(/^(\d{2}:\d{2})/);
    if (match) draft.arrivalTime = match[1];
  }
  for (const key of ["passengers", "largeBags", "cabinBags"] as const) {
    const value = Number(draft[key]);
    if (Number.isFinite(value)) draft[key] = value;
  }
  if (typeof draft.departureCountry === "string") {
    const country = draft.departureCountry.trim().toLowerCase();
    const exact = departureCountries.find((name) => name.toLowerCase() === country);
    if (exact) draft.departureCountry = exact;
  }
  if (typeof draft.flightNumber === "string") draft.flightNumber = draft.flightNumber.trim().slice(0, 12);
  if (typeof draft.airline === "string") draft.airline = draft.airline.trim().slice(0, 60);
  if (typeof draft.notes === "string") draft.notes = draft.notes.trim().slice(0, 500);
  if (typeof draft.promoCode === "string") draft.promoCode = draft.promoCode.trim().slice(0, 32);
  if (typeof draft.airportOther !== "string") draft.airportOther = "";
  if (!Array.isArray(draft.addonIds)) draft.addonIds = [];
  draft.childSeat = Boolean(draft.childSeat);
  draft.assistance = Boolean(draft.assistance);
  if (draft.passenger && typeof draft.passenger === "object") {
    const passenger = { ...(draft.passenger as Record<string, unknown>) };
    for (const key of ["firstName", "lastName", "email", "phone"] as const) {
      const value = passenger[key];
      if (typeof value === "string") passenger[key] = value.trim();
    }
    draft.passenger = passenger;
  }
  return draft;
}

const fieldLabels: Record<string, string> = {
  arrivalTime: "Arrival time",
  arrivalDate: "Arrival date",
  departureCountry: "Country of departure",
  flightNumber: "Flight number",
  destinationId: "Destination",
  passengers: "Passengers",
  "passenger.phone": "Phone number",
  "passenger.email": "Email address",
  "passenger.firstName": "First name",
  "passenger.lastName": "Last name",
};

export function bookingProblem(error: z.ZodError) {
  const issue = error.issues[0];
  if (!issue) return "Some booking details still need a look.";
  const path = issue.path.join(".");
  const label = fieldLabels[path] || "A booking detail";
  if (path === "arrivalTime") return "Set the arrival time again, using hours and minutes.";
  if (path === "arrivalDate") return "Choose the arrival date.";
  if (path === "departureCountry") return "Choose the country you are flying from from the list.";
  if (path === "destinationId") return "Choose the destination again.";
  if (path === "passenger.phone") return "Enter a phone number with at least 8 characters.";
  if (path === "passenger.email") return "Enter a valid email address.";
  return `${label} needs another look.`;
}
