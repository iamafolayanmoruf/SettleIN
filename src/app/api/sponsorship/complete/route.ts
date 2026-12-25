import { paymentsReady, stripeClient } from "@/lib/pickup/payments";
import { latestPaymentFor, markSponsorshipPaid } from "@/lib/sponsorship/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user?.email) return Response.json({ message: "Sign in to confirm payment." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  const payment = await latestPaymentFor(user.id);
  if (!payment) return Response.json({ message: "No payment was found." }, { status: 404 });
  if (payment.status === "paid") return Response.json({ payment });
  const stripe = stripeClient();
  if (!stripe || !paymentsReady() || !body?.sessionId) return Response.json({ message: "Payment has not been confirmed yet." }, { status: 402 });
  const session = await stripe.checkout.sessions.retrieve(body.sessionId);
  if (session.metadata?.sponsorshipPaymentId !== payment.id || session.payment_status !== "paid" || session.amount_total !== payment.amountPence) {
    return Response.json({ message: "Stripe has not marked this payment as complete." }, { status: 402 });
  }
  const paid = await markSponsorshipPaid(payment.id, session.id);
  return Response.json({ payment: paid });
}
