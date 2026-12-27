import { readPricing } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const pricing = await readPricing();
  return Response.json({
    vehicles: pricing.vehicles.map((vehicle) => ({
      id: vehicle.id,
      name: vehicle.name,
      description: vehicle.description,
      passengers: vehicle.passengers,
      largeBags: vehicle.largeBags,
      cabinBags: vehicle.cabinBags,
      comfort: vehicle.comfort,
      multiplier: vehicle.multiplier,
    })),
    addons: pricing.addons,
  });
}
