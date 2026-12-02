import { locationPoint } from "@/lib/locations/query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const city = url.searchParams.get("city") ?? "";
  if (!city.trim()) return Response.json({ point: null });
  try {
    const point = await locationPoint(city, url.searchParams.get("area") ?? "", url.searchParams.get("postcode") ?? "");
    return Response.json({ point }, { headers: { "Cache-Control": "public, max-age=300" } });
  } catch {
    return Response.json({ point: null });
  }
}
