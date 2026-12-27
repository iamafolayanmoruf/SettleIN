import { signedInCvUser } from "@/lib/cv/auth";
import { demoPaymentMethods, paymentServiceLabel } from "@/lib/payments/catalog";
import { confirmVerifiedPayment } from "@/lib/payments/engine";
import { loadPayment, updatePayment } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

function safeReturn(value: string | null, origin: string) {
  if (!value) return null;
  try {
    const url = new URL(value, origin);
    if (url.origin !== origin) return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("payment")?.trim() ?? "";
  const payment = id ? await loadPayment(id) : null;
  if (!payment || (payment.userId && payment.userId !== user.id) || (!payment.userId && payment.email.toLowerCase() !== user.email.toLowerCase())) {
    return Response.json({ message: "That payment could not be found." }, { status: 404 });
  }
  return Response.json({
    payment: {
      id: payment.id,
      service: paymentServiceLabel(payment.service),
      amountPence: payment.amountPence,
      status: payment.status,
      reference: payment.paymentReference,
    },
    methods: demoPaymentMethods,
  });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { paymentId?: string; method?: string; successUrl?: string } | null;
  const payment = body?.paymentId ? await loadPayment(body.paymentId) : null;
  if (!payment || (payment.userId && payment.userId !== user.id) || (!payment.userId && payment.email.toLowerCase() !== user.email.toLowerCase())) {
    return Response.json({ message: "That payment could not be found." }, { status: 404 });
  }
  const method = demoPaymentMethods.find((item) => item.id === body?.method);
  if (!method) return Response.json({ message: "Choose a payment method." }, { status: 400 });
  const origin = requestOrigin(request);
  const next = safeReturn(body?.successUrl ?? null, origin) ?? "/dashboard/payments";
  if (payment.status === "paid") return Response.json({ ok: true, url: next });
  await updatePayment(payment.id, { provider: "demo" });
  const confirmed = await confirmVerifiedPayment(
    { ...payment, provider: "demo" },
    {
      amountPence: payment.amountPence,
      currency: payment.currency,
      transactionId: `DEMO-${method.id}-${payment.id}`,
      email: payment.email,
      source: "demo",
    },
  );
  if (!confirmed.ok) return Response.json({ message: confirmed.message }, { status: 400 });
  return Response.json({ ok: true, url: next, method: method.label });
}

function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  if (host) return `${proto}://${host}`;
  return url.origin;
}
