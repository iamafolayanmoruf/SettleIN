import { signedInCvUser } from "@/lib/cv/auth";
import { paymentServiceLabel, type PaymentServiceId } from "@/lib/payments/catalog";
import { requestPlatformRefund, startPlatformCheckout } from "@/lib/payments/engine";
import { listPayments, loadPayment } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your payments." }, { status: 401 });
  return Response.json({ payments: await listPayments(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to manage payments." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { paymentId?: string; action?: string } | null;
  const payment = body?.paymentId ? await loadPayment(body.paymentId) : null;
  if (!payment || payment.userId !== user.id) return Response.json({ message: "That payment could not be found." }, { status: 404 });
  if (body?.action === "refund") {
    const refunded = await requestPlatformRefund(user.id, payment.id);
    if (!refunded.ok) return Response.json({ message: refunded.message }, { status: 400 });
    return Response.json({ ok: true, message: "Your refund request has been sent for review." });
  }
  if (payment.status === "paid") return Response.json({ message: "This payment is already complete." }, { status: 400 });
  const origin = new URL(request.url).origin;
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: payment.service as PaymentServiceId,
    requestId: payment.requestId,
    amountPence: payment.amountPence,
    currency: payment.currency,
    productName: paymentServiceLabel(payment.service),
    successUrl: `${origin}/dashboard/payments?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/dashboard/payments?cancelled=1`,
  });
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
