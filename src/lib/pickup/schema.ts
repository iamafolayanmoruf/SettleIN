import { z } from "zod";
import { isDepartureCountry } from "./countries";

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
