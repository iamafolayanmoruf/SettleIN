import { randomUUID } from "node:crypto";
import { bookingInputSchema, bookingProblem, prepareBookingDraft } from "@/lib/pickup/schema";
import { markPaid } from "@/lib/pickup/payments";
import { buildBooking } from "@/lib/pickup/service";
import { getBooking, getHold, saveHold } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { bookingId?: string; draft?: unknown; method?: string } | null;
    let booking = body?.bookingId ? (await getBooking(body.bookingId)) ?? (await getHold(body.bookingId)) : null;
    if (!booking && body?.draft) {
      const parsed = bookingInputSchema.safeParse(prepareBookingDraft(body.draft));
      if (!parsed.success) return Response.json({ message: bookingProblem(parsed.error) }, { status: 400 });
      const built = await buildBooking(parsed.data, randomUUID());
      if (!built.ok) return Response.json({ message: built.message }, { status: 422 });
      booking = built.booking;
      await saveHold(booking);
    }
    if (!booking || booking.status !== "awaiting_payment") {
      return Response.json({ message: "This booking is not waiting for payment." }, { status: 404 });
    }
    const paid = await markPaid(booking.id, null, body?.method ? `Demo ${body.method}` : "Demo Card");
    if (!paid) return Response.json({ message: "The booking could not be confirmed. Try again." }, { status: 500 });
    return Response.json({ mode: "demo" as const, holdId: booking.id, booking: paid });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Try the payment again.";
    return Response.json({ message: `We could not start payment. ${detail}` }, { status: 500 });
  }
}
