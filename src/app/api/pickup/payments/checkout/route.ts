import { randomUUID } from "node:crypto";
import { bookingInputSchema } from "@/lib/pickup/schema";
import { markPaid, paymentsReady, stripeClient } from "@/lib/pickup/payments";
import { buildBooking } from "@/lib/pickup/service";
import { getBooking, getHold, saveHold } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { bookingId?: string; draft?: unknown; method?: string } | null;
    let booking = body?.bookingId ? (await getBooking(body.bookingId)) ?? (await getHold(body.bookingId)) : null;
    if (!booking && body?.draft) {
      const parsed = bookingInputSchema.safeParse(body.draft);
      if (!parsed.success) return Response.json({ message: "Some booking details still need a look." }, { status: 400 });
      const built = await buildBooking(parsed.data, randomUUID());
      if (!built.ok) return Response.json({ message: built.message }, { status: 422 });
      booking = built.booking;
      await saveHold(booking);
    }
    if (!booking || booking.status !== "awaiting_payment") {
      return Response.json({ message: "This booking is not waiting for payment." }, { status: 404 });
    }
    const stripe = stripeClient();
    if (!stripe || !paymentsReady()) {
      const paid = await markPaid(booking.id, null, body?.method || "Card");
      if (!paid) return Response.json({ message: "The booking could not be confirmed. Try again." }, { status: 500 });
      return Response.json({ mode: "preview" as const, holdId: booking.id, booking: paid });
    }
    try {
      const origin = new URL(request.url).origin;
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: booking.passenger.email,
        client_reference_id: booking.id,
        metadata: { bookingId: booking.id },
        success_url: `${origin}/airport-pickup/confirmation/${booking.id}?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/airport-pickup/pay?hold=${booking.id}`,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "gbp",
              unit_amount: booking.totalPence,
              product_data: {
                name: `Airport pickup to ${booking.destination.city || booking.destination.label}`,
                description: `${booking.flight.departureCountry} to ${booking.flight.airportLabel} · ${booking.vehicleName}`,
              },
            },
          },
        ],
      });
      if (!session.url) {
        return Response.json({ message: "Stripe did not open a payment page. Use a secret key that starts with sk_test_ or sk_live_, and enable card payments in Stripe." }, { status: 502 });
      }
      return Response.json({ mode: "stripe" as const, url: session.url, holdId: booking.id });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Stripe could not start checkout.";
      return Response.json({ message: `Payment could not start. ${detail}` }, { status: 502 });
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Try the payment again.";
    return Response.json({ message: `We could not start payment. ${detail}` }, { status: 500 });
  }
}
