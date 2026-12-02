import { listCities } from "@/lib/locations/query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const cities = await listCities(q);
    return Response.json({ cities }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ message: "Cities could not be loaded." }, { status: 503 });
  }
}
