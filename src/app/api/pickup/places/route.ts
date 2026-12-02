import { searchPlaces } from "@/lib/pickup/maps";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") ?? "";
  if (query.trim().length < 3) return Response.json({ suggestions: [] });
  try {
    const suggestions = await searchPlaces(query);
    return Response.json({ suggestions });
  } catch {
    return Response.json({ suggestions: [], message: "Address search is busy. Try again in a moment." }, { status: 200 });
  }
}
