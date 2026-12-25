import { stripeClient } from "@/lib/pickup/payments";
import { handleCvStripeEvent } from "@/lib/cv/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret) return Response.json({ received: false }, { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ message: "Missing signature." }, { status: 400 });
  const payload = await request.text();
  try {
    const event = stripe.webhooks.constructEvent(payload, signature, secret);
    await handleCvStripeEvent(event as unknown as { id: string; type: string; data: { object: Record<string, unknown> } });
    return Response.json({ received: true });
  } catch {
    return Response.json({ message: "Webhook could not be verified." }, { status: 400 });
  }
}
