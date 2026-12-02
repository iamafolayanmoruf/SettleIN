import { refreshBooking } from "@/lib/pickup/payments";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const booking = await refreshBooking(id);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json({ booking });
}
