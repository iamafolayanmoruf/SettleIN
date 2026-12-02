import { geocodeQuery, lookupDestination } from "@/lib/pickup/maps";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const typed = url.searchParams.get("q")?.trim() ?? "";
  if (typed) {
    try {
      const destination = await geocodeQuery(typed);
      if (!destination) return Response.json({ message: "That UK postcode or address could not be found. Check the spelling and try again." }, { status: 404 });
      return Response.json({ destination });
    } catch {
      return Response.json({ message: "Address search is busy. Try the postcode on its own." }, { status: 502 });
    }
  }
  const id = url.searchParams.get("id") ?? "";
  if (!id) return Response.json({ destination: null }, { status: 400 });
  try {
    const destination = await lookupDestination(id);
    if (!destination) return Response.json({ message: "That address could not be opened." }, { status: 404 });
    return Response.json({ destination });
  } catch {
    return Response.json({ message: "We could not open that address. Try another result." }, { status: 502 });
  }
}
