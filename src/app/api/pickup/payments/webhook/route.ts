import { handleCvStripeEvent } from "@/lib/cv/payments";
import { markPaid, stripeClient } from "@/lib/pickup/payments";
import { markSponsorshipPaid } from "@/lib/sponsorship/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) return Response.json({ received: false }, { status: 200 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ message: "Missing signature." }, { status: 400 });
  const payload = await request.text();
  try {
    const event = stripe.webhooks.constructEvent(payload, signature, secret);
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const bookingId = session.metadata?.bookingId;
      if (bookingId && session.payment_status === "paid") await markPaid(bookingId, session.id);
      const sponsorshipPaymentId = session.metadata?.sponsorshipPaymentId;
      if (sponsorshipPaymentId && session.payment_status === "paid") await markSponsorshipPaid(sponsorshipPaymentId, session.id);
    }
    if (event.type.startsWith("checkout.session.") || event.type.startsWith("payment_intent.") || event.type.startsWith("charge.")) {
      await handleCvStripeEvent(event as unknown as { id: string; type: string; data: { object: Record<string, unknown> } });
    }
    return Response.json({ received: true });
  } catch {
    return Response.json({ message: "Webhook could not be verified." }, { status: 400 });
  }
}
