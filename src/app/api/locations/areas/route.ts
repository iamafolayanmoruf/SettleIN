import { listAreas } from "@/lib/locations/query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const city = url.searchParams.get("city") ?? "";
  if (!city.trim()) return Response.json({ message: "Choose a city first." }, { status: 400 });
  try {
    const areas = await listAreas(city, url.searchParams.get("q") ?? "");
    return Response.json({ areas }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ message: "Areas could not be loaded." }, { status: 503 });
  }
}
