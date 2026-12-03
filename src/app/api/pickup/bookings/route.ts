import { randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { bookingInputSchema } from "@/lib/pickup/schema";
import { buildBooking } from "@/lib/pickup/service";
import { listBookings, saveBooking } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const email = new URL(request.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
  if (!email.includes("@")) return Response.json({ bookings: [] });
  const bookings = (await listBookings()).filter((booking) => booking.passenger.email.toLowerCase() === email && booking.status !== "awaiting_payment");
  return Response.json({ bookings });
}

export async function POST(request: Request) {
  const parsed = bookingInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Some booking details still need a look." }, { status: 400 });
  try {
    const result = await buildBooking(parsed.data, randomUUID());
    if (!result.ok) return Response.json({ message: result.message }, { status: 422 });
    await saveBooking(result.booking);
    await notifyAdmins({ kind: "pickup", title: `Airport request from ${result.booking.passenger.firstName}`, body: result.booking.flight.airportLabel, href: "/admin/pickups" });
    return Response.json({ booking: result.booking });
  } catch {
    return Response.json({ message: "We could not save this booking. Try again." }, { status: 500 });
  }
}
