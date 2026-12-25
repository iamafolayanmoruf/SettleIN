import { paymentsReady, stripeClient } from "@/lib/pickup/payments";
import { latestPaymentFor, readSponsorshipPrice } from "@/lib/sponsorship/store";
import { saveStripeSession } from "@/lib/sponsorship/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user?.email) return Response.json({ message: "Sign in to pay." }, { status: 401 });
  const payment = await latestPaymentFor(user.id);
  const pricePence = await readSponsorshipPrice();
  if (!payment || payment.status !== "awaiting_payment") return Response.json({ message: "Start the payment first." }, { status: 400 });
  if (payment.amountPence !== pricePence) return Response.json({ message: "The price has changed. Start the payment again." }, { status: 400 });
  if (!paymentsReady()) return Response.json({ mode: "manual" as const, message: "Pay the amount shown. SettlingIN will confirm the payment and then give you a code." });
  const stripe = stripeClient();
  if (!stripe) return Response.json({ message: "Payment is not available right now." }, { status: 500 });
  const body = (await request.json().catch(() => null)) as { returnPath?: string } | null;
  const returnPath = body?.returnPath === "/sponsorship-update" ? "/sponsorship-update" : "/remote-software-engineer";
  const origin = new URL(request.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    client_reference_id: payment.id,
    metadata: { sponsorshipPaymentId: payment.id },
    success_url: `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${returnPath}`,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "gbp",
        unit_amount: payment.amountPence,
        product_data: { name: returnPath === "/sponsorship-update" ? "Sponsorship Update" : "Remote Software Engineer", description: "Premium job sponsorship update" },
      },
    }],
  });
  if (!session.url) return Response.json({ message: "Payment could not start." }, { status: 502 });
  await saveStripeSession(payment.id, session.id);
  return Response.json({ mode: "stripe" as const, url: session.url });
}
