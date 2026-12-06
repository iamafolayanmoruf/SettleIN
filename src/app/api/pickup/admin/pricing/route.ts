import { requirePermission } from "@/lib/admin/permissions";
import { readPricing, writePricing } from "@/lib/pickup/store";
import type { PricingConfig } from "@/lib/pickup/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json({ pricing: await readPricing() });
}

export async function PUT(request: Request) {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as PricingConfig | null;
  if (!body || !validPricing(body)) return Response.json({ message: "Check the fare numbers and try again." }, { status: 400 });
  await writePricing(normalise(body));
  return Response.json({ pricing: await readPricing() });
}

function validPricing(config: PricingConfig) {
  if (!Array.isArray(config.vehicles) || config.vehicles.length < 1) return false;
  if (!Array.isArray(config.addons) || !Array.isArray(config.discounts) || !Array.isArray(config.offers)) return false;
  const numbers = config.vehicles.flatMap((vehicle) => [vehicle.baseFarePence, vehicle.perMilePence, vehicle.perMinutePence, vehicle.multiplier]);
  return numbers.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 1_000_000);
}

function normalise(config: PricingConfig): PricingConfig {
  return {
    ...config,
    currency: "GBP",
    airportFeePence: Math.round(config.airportFeePence),
    vehicles: config.vehicles.map((vehicle) => ({
      ...vehicle,
      baseFarePence: Math.round(vehicle.baseFarePence),
      perMilePence: Math.round(vehicle.perMilePence),
      perMinutePence: Math.round(vehicle.perMinutePence),
    })),
    addons: config.addons.map((addon) => ({ ...addon, pricePence: Math.round(addon.pricePence) })),
    discounts: config.discounts.map((discount) => ({ ...discount, code: discount.code.trim().toUpperCase() })),
    holidays: config.holidays.map((day) => day.trim()).filter(Boolean),
  };
}
