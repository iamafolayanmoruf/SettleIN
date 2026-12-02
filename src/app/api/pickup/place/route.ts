import { lookupDestination } from "@/lib/pickup/maps";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return Response.json({ destination: null }, { status: 400 });
  try {
    const destination = await lookupDestination(id);
    if (!destination) return Response.json({ message: "That address could not be opened." }, { status: 404 });
    return Response.json({ destination });
  } catch {
    return Response.json({ message: "We could not open that address. Try another result." }, { status: 502 });
  }
}
