import { startPlatformCheckout } from "@/lib/payments/engine";
import { latestPaymentFor, readSponsorshipPrice, saveStripeSession } from "@/lib/sponsorship/store";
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
  const body = (await request.json().catch(() => null)) as { returnPath?: string } | null;
  const returnPath = body?.returnPath === "/sponsorship-update" ? "/sponsorship-update" : "/remote-software-engineer";
  const origin = new URL(request.url).origin;
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    service: returnPath === "/sponsorship-update" ? "sponsorship" : "remote_software",
    requestId: payment.id,
    amountPence: payment.amountPence,
    productName: returnPath === "/sponsorship-update" ? "Sponsorship Update" : "Remote Software Engineer",
    successUrl: `${origin}${returnPath}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}${returnPath}?cancelled=1`,
  });
  if (!checkout.ok) return Response.json({ mode: "manual" as const, message: checkout.message });
  await saveStripeSession(payment.id, checkout.sessionId);
  return Response.json({ mode: "stripe" as const, url: checkout.url });
}
