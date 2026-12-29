import {
  PICKUP_AIRPORT_FEE_PENCE,
  PICKUP_BASE_FARE_PENCE,
  PICKUP_BOOKING_FEE_PENCE,
  PICKUP_PER_MILE_PENCE,
  type FareLine,
  type PricingConfig,
  type VehicleConfig,
} from "./types";

export type FareInput = {
  miles: number;
  minutes: number;
  arrivalDate: string;
  arrivalTime: string;
  passengers: number;
  largeBags: number;
  cabinBags: number;
  promoCode: string;
};

function hourOf(time: string) {
  const hour = Number(time.slice(0, 2));
  return Number.isFinite(hour) ? hour : 0;
}

function inWindow(hour: number, start: number, end: number) {
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export function activeSurcharge(config: PricingConfig, arrivalDate: string, arrivalTime: string) {
  if (config.holidays.includes(arrivalDate)) {
    return { label: config.holidayLabel, bps: config.holidaySurchargeBps };
  }
  const hour = hourOf(arrivalTime);
  if (inWindow(hour, config.night.startHour, config.night.endHour)) {
    return { label: config.night.label, bps: config.night.surchargeBps };
  }
  const peak = config.peakWindows.find((window) => inWindow(hour, window.startHour, window.endHour));
  if (peak) return { label: peak.label, bps: peak.surchargeBps };
  return null;
}

function discountFor(config: PricingConfig, promoCode: string) {
  const code = promoCode.trim().toUpperCase();
  const match = code ? config.discounts.find((item) => item.active && item.code.toUpperCase() === code) : undefined;
  const offer = config.offers
    .filter((item) => item.active && item.percentOff > 0)
    .sort((a, b) => b.percentOff - a.percentOff)[0];
  if (match && (!offer || match.percentOff >= offer.percentOff)) {
    return { label: match.label, percentOff: match.percentOff, unknownCode: false };
  }
  if (offer) return { label: offer.label, percentOff: offer.percentOff, unknownCode: Boolean(code) && !match };
  if (code && !match) return { label: null, percentOff: 0, unknownCode: true };
  return { label: null, percentOff: 0, unknownCode: false };
}

export function billedMiles(miles: number) {
  const distance = Number.isFinite(miles) ? Math.max(0, miles) : 0;
  return Math.round(distance * 10) / 10;
}

export function pickupFareBreakdown(miles: number) {
  const distance = billedMiles(miles);
  const basePence = PICKUP_BASE_FARE_PENCE;
  const distancePence = Math.round(distance * PICKUP_PER_MILE_PENCE);
  const airportPence = PICKUP_AIRPORT_FEE_PENCE;
  const bookingPence = PICKUP_BOOKING_FEE_PENCE;
  return {
    basePence,
    distancePence,
    airportPence,
    bookingPence,
    farePence: basePence + distancePence + airportPence + bookingPence,
  };
}

function priceVehicle(vehicle: VehicleConfig, input: FareInput): FareLine {
  const reasons: string[] = [];
  if (input.passengers > vehicle.passengers) reasons.push(`Up to ${vehicle.passengers} passengers`);
  if (input.largeBags > vehicle.largeBags) reasons.push(`Up to ${vehicle.largeBags} suitcases`);
  const fare = pickupFareBreakdown(input.miles);
  return {
    vehicleId: vehicle.id,
    available: reasons.length === 0,
    unavailableReason: reasons.length ? reasons.join(". ") : null,
    basePence: fare.basePence,
    distancePence: fare.distancePence,
    timePence: 0,
    airportPence: fare.airportPence,
    bookingPence: fare.bookingPence,
    multiplier: 1,
    surchargeLabel: null,
    surchargePence: 0,
    discountLabel: null,
    discountPence: 0,
    farePence: fare.farePence,
  };
}

export function priceAllVehicles(config: PricingConfig, input: FareInput) {
  const discount = discountFor(config, input.promoCode);
  return {
    fares: config.vehicles.map((vehicle) => priceVehicle(vehicle, input)),
    discountMessage: discount.unknownCode ? "That code is not active." : null,
  };
}

export function addonTotal(config: PricingConfig, addonIds: string[]) {
  return addonIds.reduce((sum, id) => sum + (config.addons.find((addon) => addon.id === id)?.pricePence ?? 0), 0);
}

export function bookingTotal(farePence: number, config: PricingConfig, addonIds: string[]) {
  return farePence + addonTotal(config, addonIds);
}

export function customerFareLines(fare: FareLine | undefined, miles: number) {
  const bookingPence = fare?.bookingPence ?? PICKUP_BOOKING_FEE_PENCE;
  return [
    { label: "Base Fare", value: fare?.basePence ?? PICKUP_BASE_FARE_PENCE },
    { label: `Distance Charge (${miles.toFixed(1)} miles × £3.00)`, value: fare?.distancePence ?? 0 },
    { label: "Airport Fee", value: fare?.airportPence ?? PICKUP_AIRPORT_FEE_PENCE },
    { label: "Booking Fee", value: bookingPence },
  ];
}
