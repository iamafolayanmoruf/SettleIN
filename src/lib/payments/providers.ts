import { createHmac, timingSafeEqual } from "node:crypto";
import { stripeClient } from "@/lib/pickup/payments";
import type { PaymentProviderId } from "./catalog";

export type VerifiedPaymentEvent = {
  id: string;
  provider: PaymentProviderId;
  type: string;
  paymentId: string;
  requestId: string;
  service: string;
  reference: string;
  transactionId: string;
  amountPence: number;
  currency: string;
  email: string;
  status: "paid" | "failed" | "cancelled" | "expired" | "refunded" | "partially_refunded" | "chargeback_under_review" | "chargeback_won" | "chargeback_lost" | "ignored";
  refundAmountPence: number;
};

export function activeProvider(): PaymentProviderId | null {
  if (process.env.STRIPE_SECRET_KEY?.trim()) return "stripe";
  if (process.env.PAYSTACK_SECRET_KEY?.trim()) return "paystack";
  if (process.env.FLUTTERWAVE_SECRET_KEY?.trim()) return "flutterwave";
  return null;
}

export function providerReady(provider: PaymentProviderId) {
  if (provider === "stripe") return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
  if (provider === "paystack") return Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
  return Boolean(process.env.FLUTTERWAVE_SECRET_KEY?.trim() && process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim());
}

function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createProviderCheckout(input: {
  provider: PaymentProviderId;
  paymentId: string;
  reference: string;
  email: string;
  amountPence: number;
  currency: string;
  service: string;
  requestId: string;
  productName: string;
  successUrl: string;
  cancelUrl: string;
}) {
  if (input.provider === "stripe") {
    const stripe = stripeClient();
    if (!stripe) return { ok: false as const, message: "Stripe is not configured." };
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: input.email || undefined,
      client_reference_id: input.reference,
      metadata: {
        platformPaymentId: input.paymentId,
        paymentReference: input.reference,
        service: input.service,
        requestId: input.requestId,
      },
      payment_intent_data: {
        metadata: {
          platformPaymentId: input.paymentId,
          paymentReference: input.reference,
          service: input.service,
          requestId: input.requestId,
        },
      },
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: input.currency,
          unit_amount: input.amountPence,
          product_data: { name: input.productName },
        },
      }],
    });
    if (!session.url) return { ok: false as const, message: "Payment could not start." };
    return { ok: true as const, url: session.url, sessionId: session.id };
  }

  if (input.provider === "paystack") {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret) return { ok: false as const, message: "Paystack is not configured." };
    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountPence,
        currency: input.currency.toUpperCase(),
        reference: input.reference,
        callback_url: input.successUrl.replace("{CHECKOUT_SESSION_ID}", input.reference),
        metadata: { platformPaymentId: input.paymentId, service: input.service, requestId: input.requestId },
      }),
    });
    const body = (await response.json().catch(() => null)) as { status?: boolean; data?: { authorization_url?: string; reference?: string } } | null;
    if (!body?.status || !body.data?.authorization_url) return { ok: false as const, message: "Paystack could not start payment." };
    return { ok: true as const, url: body.data.authorization_url, sessionId: body.data.reference || input.reference };
  }

  const secret = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!secret) return { ok: false as const, message: "Flutterwave is not configured." };
  const response = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      tx_ref: input.reference,
      amount: input.amountPence / 100,
      currency: input.currency.toUpperCase(),
      redirect_url: input.successUrl.replace("{CHECKOUT_SESSION_ID}", input.reference),
      customer: { email: input.email },
      meta: { platformPaymentId: input.paymentId, service: input.service, requestId: input.requestId },
      customizations: { title: input.productName },
    }),
  });
  const body = (await response.json().catch(() => null)) as { status?: string; data?: { link?: string } } | null;
  if (body?.status !== "success" || !body.data?.link) return { ok: false as const, message: "Flutterwave could not start payment." };
  return { ok: true as const, url: body.data.link, sessionId: input.reference };
}

export async function verifyStripeWebhook(payload: string, signature: string | null) {
  const stripe = stripeClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!stripe || !secret || !signature) return null;
  const event = stripe.webhooks.constructEvent(payload, signature, secret);
  return normalizeStripeEvent(event as unknown as { id: string; type: string; data: { object: Record<string, unknown> } });
}

export function verifyPaystackWebhook(payload: string, signature: string | null) {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret || !signature) return null;
  const digest = createHmac("sha512", secret).update(payload).digest("hex");
  if (!safeEqual(digest, signature)) return null;
  const event = JSON.parse(payload) as { event?: string; data?: Record<string, unknown> };
  return normalizePaystackEvent(event);
}

export function verifyFlutterwaveWebhook(payload: string, signature: string | null) {
  const secret = process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim();
  if (!secret || !signature || !safeEqual(secret, signature)) return null;
  const event = JSON.parse(payload) as { event?: string; data?: Record<string, unknown> };
  return normalizeFlutterwaveEvent(event);
}

function meta(object: Record<string, unknown>) {
  return (object.metadata ?? object.meta ?? {}) as Record<string, string>;
}

function normalizeStripeEvent(event: { id: string; type: string; data: { object: Record<string, unknown> } }): VerifiedPaymentEvent {
  const object = event.data.object;
  const metadata = meta(object);
  const amount = typeof object.amount_total === "number" ? object.amount_total : typeof object.amount === "number" ? object.amount : 0;
  const refunded = typeof object.amount_refunded === "number" ? object.amount_refunded : 0;
  let status: VerifiedPaymentEvent["status"] = "ignored";
  if (event.type === "checkout.session.completed" && object.payment_status === "paid") status = "paid";
  else if (event.type === "checkout.session.expired") status = "expired";
  else if (event.type === "checkout.session.async_payment_failed" || event.type === "payment_intent.payment_failed") status = "failed";
  else if (event.type === "payment_intent.canceled") status = "cancelled";
  else if (event.type === "charge.refunded" || event.type === "charge.refund.updated") status = refunded > 0 && refunded < amount ? "partially_refunded" : "refunded";
  else if (event.type.startsWith("charge.dispute.")) status = event.type.endsWith(".closed") ? (object.status === "won" ? "chargeback_won" : "chargeback_lost") : "chargeback_under_review";
  return {
    id: event.id,
    provider: "stripe",
    type: event.type,
    paymentId: metadata.platformPaymentId || "",
    requestId: metadata.requestId || metadata.cvRequestId || metadata.bookingId || metadata.accommodationRequestId || "",
    service: metadata.service || (metadata.cvPaymentId ? "uk_cv_assistant" : metadata.bookingId ? "airport_pickup" : metadata.sponsorshipPaymentId ? "sponsorship" : metadata.accommodationRequestId ? "accommodation" : ""),
    reference: metadata.paymentReference || String(object.client_reference_id ?? ""),
    transactionId: String(object.payment_intent ?? object.id ?? ""),
    amountPence: amount,
    currency: String(object.currency ?? "gbp").toLowerCase(),
    email: String(object.customer_email ?? object.receipt_email ?? ""),
    status,
    refundAmountPence: refunded,
  };
}

function normalizePaystackEvent(event: { event?: string; data?: Record<string, unknown> }): VerifiedPaymentEvent {
  const data = event.data ?? {};
  const metadata = meta(data);
  const type = event.event ?? "";
  let status: VerifiedPaymentEvent["status"] = "ignored";
  if (type === "charge.success") status = "paid";
  else if (type === "charge.failed") status = "failed";
  else if (type === "refund.processed") status = "refunded";
  return {
    id: String(data.id ?? data.reference ?? type),
    provider: "paystack",
    type,
    paymentId: metadata.platformPaymentId || "",
    requestId: metadata.requestId || "",
    service: metadata.service || "",
    reference: String(data.reference ?? ""),
    transactionId: String(data.id ?? data.reference ?? ""),
    amountPence: Number(data.amount ?? 0),
    currency: String(data.currency ?? "gbp").toLowerCase(),
    email: String((data.customer as { email?: string } | undefined)?.email ?? ""),
    status,
    refundAmountPence: Number(data.amount ?? 0),
  };
}

function normalizeFlutterwaveEvent(event: { event?: string; data?: Record<string, unknown> }): VerifiedPaymentEvent {
  const data = event.data ?? {};
  const metadata = meta(data);
  const type = event.event ?? "";
  const amount = Math.round(Number(data.amount ?? 0) * 100);
  let status: VerifiedPaymentEvent["status"] = "ignored";
  if ((type === "charge.completed" || data.status === "successful") && String(data.status) === "successful") status = "paid";
  else if (String(data.status) === "failed") status = "failed";
  return {
    id: String(data.id ?? data.tx_ref ?? type),
    provider: "flutterwave",
    type,
    paymentId: metadata.platformPaymentId || "",
    requestId: metadata.requestId || "",
    service: metadata.service || "",
    reference: String(data.tx_ref ?? ""),
    transactionId: String(data.id ?? data.flw_ref ?? ""),
    amountPence: amount,
    currency: String(data.currency ?? "gbp").toLowerCase(),
    email: String((data.customer as { email?: string } | undefined)?.email ?? ""),
    status,
    refundAmountPence: amount,
  };
}

export async function retrieveProviderPayment(provider: string, sessionId: string) {
  if (provider === "stripe") {
    const stripe = stripeClient();
    if (!stripe || !sessionId) return null;
    const session = await stripe.checkout.sessions.retrieve(sessionId).catch(() => null);
    if (!session) return null;
    return {
      paid: session.payment_status === "paid",
      expired: session.status === "expired",
      amountPence: session.amount_total ?? 0,
      currency: session.currency ?? "gbp",
      transactionId: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
      email: session.customer_email ?? "",
    };
  }
  if (provider === "paystack") {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret || !sessionId) return null;
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(sessionId)}`, { headers: { Authorization: `Bearer ${secret}` } });
    const body = (await response.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string; id?: number; customer?: { email?: string } } } | null;
    if (!body?.data) return null;
    return { paid: body.data.status === "success", expired: false, amountPence: Number(body.data.amount ?? 0), currency: String(body.data.currency ?? "gbp").toLowerCase(), transactionId: String(body.data.id ?? sessionId), email: body.data.customer?.email ?? "" };
  }
  const secret = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!secret || !sessionId) return null;
  const response = await fetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(sessionId)}`, { headers: { Authorization: `Bearer ${secret}` } });
  const body = (await response.json().catch(() => null)) as { data?: { status?: string; amount?: number; currency?: string; id?: number; customer?: { email?: string } } } | null;
  if (!body?.data) return null;
  return { paid: body.data.status === "successful", expired: false, amountPence: Math.round(Number(body.data.amount ?? 0) * 100), currency: String(body.data.currency ?? "gbp").toLowerCase(), transactionId: String(body.data.id ?? sessionId), email: body.data.customer?.email ?? "" };
}

export async function refundProviderPayment(provider: string, transactionId: string) {
  if (provider !== "stripe") return { ok: false as const, message: "Refunds for this provider are recorded for manual processing." };
  const stripe = stripeClient();
  if (!stripe || !transactionId) return { ok: false as const, message: "The refund could not be started." };
  await stripe.refunds.create({ payment_intent: transactionId });
  return { ok: true as const };
}
