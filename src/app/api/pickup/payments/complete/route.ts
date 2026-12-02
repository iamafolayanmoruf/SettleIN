import { loadPayable, markPaid, paymentsReady, stripeClient } from "@/lib/pickup/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { bookingId?: string; sessionId?: string; method?: string } | null;
  if (!body?.bookingId) return Response.json({ message: "Missing booking." }, { status: 400 });
  const booking = await loadPayable(body.bookingId);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  if (booking.status !== "awaiting_payment") return Response.json({ booking });

  const stripe = stripeClient();
  if (stripe && paymentsReady()) {
    if (!body.sessionId) return Response.json({ message: "Payment has not been confirmed yet." }, { status: 402 });
    const session = await stripe.checkout.sessions.retrieve(body.sessionId);
    if (session.metadata?.bookingId !== booking.id || session.payment_status !== "paid" || session.amount_total !== booking.totalPence) {
      return Response.json({ message: "Stripe has not marked this payment as complete." }, { status: 402 });
    }
    const paid = await markPaid(booking.id, session.id, session.payment_method_types?.[0] || "card");
    return Response.json({ booking: paid });
  }

  const paid = await markPaid(booking.id, null, body.method || "Card");
  return Response.json({ booking: paid, preview: true });
}
