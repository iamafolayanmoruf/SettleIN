import type { FareLine, PricingConfig, VehicleConfig } from "./types";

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

function smallVehicle(config: PricingConfig) {
  return config.vehicles.find((vehicle) => vehicle.id === "small") ?? config.vehicles[0];
}

function priceSmall(vehicle: VehicleConfig, config: PricingConfig, input: FareInput, surcharge: { label: string; bps: number } | null, discount: { label: string | null; percentOff: number }): FareLine {
  const basePence = vehicle.baseFarePence;
  const distancePence = Math.round(input.miles * vehicle.perMilePence);
  const timePence = Math.round(input.minutes * vehicle.perMinutePence);
  const airportPence = config.airportFeePence;
  const beforeMultiplier = basePence + distancePence + timePence + airportPence;
  const multiplied = Math.round(beforeMultiplier * (vehicle.multiplier || 1));
  const surchargePence = surcharge ? Math.round(multiplied * (surcharge.bps / 10000)) : 0;
  const beforeDiscount = multiplied + surchargePence;
  const discountPence = discount.percentOff > 0 ? Math.round(beforeDiscount * (discount.percentOff / 100)) : 0;
  return {
    vehicleId: vehicle.id,
    available: true,
    unavailableReason: null,
    basePence,
    distancePence,
    timePence,
    airportPence,
    multiplier: vehicle.multiplier || 1,
    surchargeLabel: surcharge?.label ?? null,
    surchargePence,
    discountLabel: discount.label,
    discountPence,
    farePence: Math.max(0, beforeDiscount - discountPence),
  };
}

function scaleFare(small: FareLine, vehicle: VehicleConfig, input: FareInput): FareLine {
  const reasons: string[] = [];
  if (input.passengers > vehicle.passengers) reasons.push(`Up to ${vehicle.passengers} passengers`);
  if (input.largeBags > vehicle.largeBags) reasons.push(`Up to ${vehicle.largeBags} suitcases`);
  const multiplier = vehicle.multiplier || 1;
  return {
    vehicleId: vehicle.id,
    available: reasons.length === 0,
    unavailableReason: reasons.length ? reasons.join(". ") : null,
    basePence: Math.round(small.basePence * multiplier),
    distancePence: Math.round(small.distancePence * multiplier),
    timePence: Math.round(small.timePence * multiplier),
    airportPence: Math.round(small.airportPence * multiplier),
    multiplier,
    surchargeLabel: small.surchargeLabel,
    surchargePence: Math.round(small.surchargePence * multiplier),
    discountLabel: small.discountLabel,
    discountPence: Math.round(small.discountPence * multiplier),
    farePence: Math.max(0, Math.round(small.farePence * multiplier)),
  };
}

export function priceAllVehicles(config: PricingConfig, input: FareInput) {
  const surcharge = activeSurcharge(config, input.arrivalDate, input.arrivalTime);
  const discount = discountFor(config, input.promoCode);
  const small = priceSmall(smallVehicle(config), config, input, surcharge, discount);
  return {
    fares: config.vehicles.map((vehicle) => scaleFare(small, vehicle, input)),
    discountMessage: discount.unknownCode ? "That code is not active." : null,
  };
}

export function addonTotal(config: PricingConfig, addonIds: string[]) {
  return addonIds.reduce((sum, id) => sum + (config.addons.find((addon) => addon.id === id)?.pricePence ?? 0), 0);
}

export function bookingTotal(farePence: number, config: PricingConfig, addonIds: string[]) {
  return farePence + addonTotal(config, addonIds);
}
