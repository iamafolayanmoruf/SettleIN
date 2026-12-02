import { searchLocations } from "@/lib/locations/query";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const results = await searchLocations(q);
    return Response.json({ results }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=600" } });
  } catch {
    return Response.json({ message: "Location search failed." }, { status: 503 });
  }
}
