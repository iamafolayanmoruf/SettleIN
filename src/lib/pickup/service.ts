import { bookingTotal, priceAllVehicles } from "./pricing";
import { lookupDestination, originForAirport, routeBetween } from "./maps";
import type { BookingInput, QuoteInput } from "./schema";
import { readPricing } from "./store";
import type { PickupBooking, RouteQuote } from "./types";

export async function buildQuote(input: QuoteInput): Promise<{ ok: true; quote: RouteQuote } | { ok: false; message: string }> {
  const origin = await originForAirport(input.airportId, input.airportOther);
  if (!origin) return { ok: false, message: input.airportId === "OTHER" ? "Type the airport name so we can price the ride." : "Choose an arrival airport." };
  const destination = await lookupDestination(input.destinationId);
  if (!destination) return { ok: false, message: "Choose a destination from the suggestions." };
  const departure = new Date(`${input.arrivalDate}T${input.arrivalTime}:00`);
  const route = await routeBetween(origin, destination, Number.isNaN(departure.getTime()) ? null : departure);
  const pricing = await readPricing();
  const priced = priceAllVehicles(pricing, { ...input, miles: route.miles, minutes: route.minutes });
  return {
    ok: true,
    quote: {
      provider: route.provider,
      miles: route.miles,
      minutes: route.minutes,
      path: route.path,
      origin,
      destination,
      fares: priced.fares,
      addons: pricing.addons,
      discountMessage: priced.discountMessage,
    },
  };
}

export async function buildBooking(input: BookingInput, id: string): Promise<{ ok: true; booking: PickupBooking } | { ok: false; message: string }> {
  const quoted = await buildQuote(input);
  if (!quoted.ok) return quoted;
  const fare = quoted.quote.fares.find((item) => item.vehicleId === input.vehicleId);
  if (!fare) return { ok: false, message: "Choose a vehicle." };
  if (!fare.available) return { ok: false, message: fare.unavailableReason || "That vehicle cannot take this luggage." };
  const pricing = await readPricing();
  const knownAddons = input.addonIds.filter((addonId) => pricing.addons.some((addon) => addon.id === addonId));
  const vehicle = pricing.vehicles.find((item) => item.id === input.vehicleId);
  const booking: PickupBooking = {
    id,
    createdAt: new Date().toISOString(),
    paidAt: null,
    status: "awaiting_payment",
    passenger: input.passenger,
    flight: {
      airportId: input.airportId,
      airportLabel: quoted.quote.origin.label,
      departureCountry: input.departureCountry,
      airline: input.airline,
      flightNumber: input.flightNumber.toUpperCase(),
      arrivalDate: input.arrivalDate,
      arrivalTime: input.arrivalTime,
      passengers: input.passengers,
      largeBags: input.largeBags,
      cabinBags: input.cabinBags,
      childSeat: input.childSeat,
      assistance: input.assistance,
      notes: input.notes,
    },
    destination: quoted.quote.destination,
    vehicleId: input.vehicleId,
    vehicleName: vehicle?.name ?? "Vehicle",
    addonIds: knownAddons,
    promoCode: input.promoCode.toUpperCase(),
    quote: quoted.quote,
    totalPence: bookingTotal(fare.farePence, pricing, knownAddons),
    stripeSessionId: null,
    driver: null,
    reference: "",
    paymentReference: "",
    paymentMethod: null,
    email: null,
  };
  return { ok: true, booking };
}
