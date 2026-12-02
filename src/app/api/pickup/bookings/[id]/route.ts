import { loadPayable } from "@/lib/pickup/payments";
import { getBooking, saveBooking } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const booking = await loadPayable(id);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json({ booking });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string; action?: string } | null;
  const booking = await getBooking(id);
  if (!booking || booking.passenger.email.toLowerCase() !== (body?.email || "").trim().toLowerCase()) {
    return Response.json({ message: "That booking could not be found." }, { status: 404 });
  }
  if (body?.action !== "cancel") return Response.json({ message: "Nothing to update." }, { status: 400 });
  if (booking.status !== "pending_driver" && booking.status !== "driver_assigned") {
    return Response.json({ message: "This ride can no longer be cancelled here." }, { status: 409 });
  }
  const next = { ...booking, status: "cancelled" as const, driver: null };
  await saveBooking(next);
  return Response.json({ booking: next });
}
