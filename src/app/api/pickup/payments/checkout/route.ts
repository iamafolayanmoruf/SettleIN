import { getBooking } from "@/lib/pickup/store";
import { paymentsReady, stripeClient } from "@/lib/pickup/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { bookingId?: string } | null;
  const booking = body?.bookingId ? await getBooking(body.bookingId) : null;
  if (!booking || booking.status !== "awaiting_payment") {
    return Response.json({ message: "This booking is not waiting for payment." }, { status: 404 });
  }
  const stripe = stripeClient();
  if (!stripe || !paymentsReady()) return Response.json({ mode: "preview" as const });
  const origin = new URL(request.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: booking.passenger.email,
    client_reference_id: booking.id,
    metadata: { bookingId: booking.id },
    success_url: `${origin}/airport-pickup/confirmation/${booking.id}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/airport-pickup/pay/${booking.id}`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "gbp",
          unit_amount: booking.totalPence,
          product_data: {
            name: `Airport pickup to ${booking.destination.city || booking.destination.label}`,
            description: `${booking.flight.airportLabel} · ${booking.vehicleName}`,
          },
        },
      },
    ],
    allowed_payment_method_types: ["card"],
  });
  return Response.json({ mode: "stripe" as const, url: session.url });
}
