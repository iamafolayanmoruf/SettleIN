import { listPostcodeDistricts } from "@/lib/locations/query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const city = url.searchParams.get("city") ?? "";
  const area = url.searchParams.get("area") ?? "";
  if (!city.trim() || !area.trim()) return Response.json({ message: "Choose a city and an area first." }, { status: 400 });
  try {
    const postcodes = await listPostcodeDistricts(city, area, url.searchParams.get("q") ?? "");
    return Response.json({ postcodes }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ message: "Postcode districts could not be loaded." }, { status: 503 });
  }
}
