import { randomBytes } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { sendPartnerMail } from "@/lib/partner/mail";
import { paymentServiceHref, paymentServiceLabel, type PaymentProviderId, type PaymentServiceId } from "./catalog";
import { refundProviderPayment, retrieveProviderPayment, type VerifiedPaymentEvent } from "./providers";
import {
  findPayment,
  finishWebhook,
  insertPayment,
  listPayments,
  loadPayment,
  paidSibling,
  paymentWriter,
  rememberWebhook,
  updatePayment,
  writePaymentAudit,
  type PlatformPayment,
} from "./store";

function paymentId() {
  return `PAY-${randomBytes(6).toString("hex").toUpperCase()}`;
}

function paymentReference() {
  return `SPR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function receiptNumber() {
  return `RCT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

async function notifyUser(payment: PlatformPayment, subject: string, body: string) {
  const supabase = paymentWriter();
  if (supabase && payment.userId) {
    await supabase.from("account_notices").insert({
      account_id: payment.userId,
      channel: "in_app",
      subject,
      body,
      href: "/dashboard/payments",
    });
  }
  if (payment.email) await sendPartnerMail(payment.email, subject, body);
}

export async function startPlatformCheckout(input: {
  userId?: string | null;
  email: string;
  fullName?: string;
  service: PaymentServiceId;
  requestId: string;
  amountPence: number;
  currency?: string;
  productName: string;
  successUrl: string;
  cancelUrl: string;
  provider?: PaymentProviderId;
}) {
  const provider: PaymentProviderId = "demo";
  const existing = await findPayment({ requestId: input.requestId, service: input.service });
  if (existing?.status === "paid") return { ok: false as const, message: "This request is already paid." };
  const id = existing && existing.status !== "paid" ? existing.id : paymentId();
  const reference = existing?.paymentReference || paymentReference();
  if (!existing) {
    const saved = await insertPayment({
      id,
      userId: input.userId,
      email: input.email,
      fullName: input.fullName,
      service: input.service,
      requestId: input.requestId,
      amountPence: input.amountPence,
      currency: input.currency ?? "gbp",
      provider,
      paymentReference: reference,
    });
    if (!saved.ok) return saved;
  }
  const sessionId = `DEMO-${id}`;
  const origin = new URL(input.successUrl).origin;
  const successUrl = input.successUrl.replace("{CHECKOUT_SESSION_ID}", sessionId);
  const checkout = {
    ok: true as const,
    sessionId,
    url: `${origin}/pay/demo?payment=${encodeURIComponent(id)}&success=${encodeURIComponent(successUrl)}&cancel=${encodeURIComponent(input.cancelUrl)}`,
  };
  await updatePayment(id, { status: "payment_processing", provider_session_id: checkout.sessionId, provider });
  const payment = await loadPayment(id);
  if (payment) {
    await notifyUser(payment, "Payment initiated", `Your ${paymentServiceLabel(payment.service)} payment of £${(payment.amountPence / 100).toFixed(2)} has started. The request stays Payment Pending until the payment is verified.`);
    await writePaymentAudit({ userId: payment.userId, requestId: payment.requestId, service: payment.service, provider, paymentReference: reference, eventType: "payment_initiated", previousStatus: existing?.status ?? "", newStatus: "payment_processing", result: "checkout_created" });
  }
  return { ok: true as const, url: checkout.url, paymentId: id, reference, sessionId: checkout.sessionId };
}

async function resolvePayment(event: VerifiedPaymentEvent) {
  if (event.paymentId) {
    const byId = await loadPayment(event.paymentId);
    if (byId) return byId;
  }
  if (event.reference) {
    const byReference = await findPayment({ reference: event.reference });
    if (byReference) return byReference;
  }
  if (event.transactionId) {
    const byTransaction = await findPayment({ transactionId: event.transactionId });
    if (byTransaction) return byTransaction;
    const bySession = await findPayment({ sessionId: event.transactionId });
    if (bySession) return bySession;
  }
  if (event.requestId && event.service) return findPayment({ requestId: event.requestId, service: event.service });
  return null;
}

export async function confirmVerifiedPayment(payment: PlatformPayment, input: { amountPence: number; currency: string; transactionId: string; email?: string; source: string; eventId?: string }) {
  if (payment.status === "paid") return { ok: true as const, duplicate: true };
  if (input.amountPence !== payment.amountPence || input.currency.toLowerCase() !== payment.currency.toLowerCase()) {
    await updatePayment(payment.id, { reconciliation_status: "mismatch" });
    await notifyAdmins({ kind: "payments", title: "Payment mismatch", body: payment.paymentReference, href: "/admin/payments" });
    await writePaymentAudit({ eventId: input.eventId, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, transactionId: input.transactionId, paymentReference: payment.paymentReference, eventType: "payment_mismatch", previousStatus: payment.status, newStatus: payment.status, result: "amount_or_currency_mismatch" });
    return { ok: false as const, message: "The payment amount or currency did not match." };
  }
  if (input.email && payment.email && input.email.toLowerCase() !== payment.email.toLowerCase()) {
    await updatePayment(payment.id, { reconciliation_status: "mismatch" });
    await writePaymentAudit({ eventId: input.eventId, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, paymentReference: payment.paymentReference, eventType: "payment_mismatch", result: "email_mismatch" });
    return { ok: false as const, message: "The payment email did not match." };
  }
  const duplicate = await paidSibling(payment);
  const receipt = receiptNumber();
  await updatePayment(payment.id, {
    status: "paid",
    transaction_id: input.transactionId,
    receipt_number: receipt,
    paid_at: new Date().toISOString(),
    duplicate,
    unmatched: false,
    reconciliation_status: duplicate ? "duplicate" : "matched",
  });
  const paid = { ...payment, status: "paid", transactionId: input.transactionId, receiptNumber: receipt, duplicate };
  if (duplicate) {
    await notifyAdmins({ kind: "payments", title: "Duplicate payment", body: payment.paymentReference, href: "/admin/payments", requestId: payment.requestId });
  } else {
    const { fulfillPaidService } = await import("./services");
    await fulfillPaidService(paid, input.transactionId);
    await notifyUser(paid, "Payment successful", `Thank you. Your payment of £${(paid.amountPence / 100).toFixed(2)} for ${paymentServiceLabel(paid.service)} has been verified. Receipt ${receipt}.`);
    await notifyAdmins({ kind: "payments", title: `${paymentServiceLabel(paid.service)} payment received`, body: paid.paymentReference, href: paymentServiceHref(paid.service), requestId: paid.requestId });
  }
  await writePaymentAudit({ eventId: input.eventId, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, transactionId: input.transactionId, paymentReference: payment.paymentReference, eventType: duplicate ? "duplicate_payment" : "payment_paid", previousStatus: payment.status, newStatus: "paid", result: input.source });
  return { ok: true as const, duplicate };
}

export async function processVerifiedEvent(event: VerifiedPaymentEvent, ipAddress = "") {
  const seen = await rememberWebhook(event.id, event.provider, event.type);
  if (seen.duplicate) return { ok: true as const, duplicate: true };
  try {
    const payment = await resolvePayment(event);
    if (!payment) {
      if (event.status === "paid") {
        const id = paymentId();
        await insertPayment({
          id,
          email: event.email,
          service: event.service || "marketplace",
          requestId: event.requestId,
          amountPence: event.amountPence || 1,
          currency: event.currency,
          provider: event.provider,
          paymentReference: event.reference || id,
        });
        await updatePayment(id, { unmatched: true, status: "paid", transaction_id: event.transactionId, reconciliation_status: "unmatched", paid_at: new Date().toISOString() });
        await notifyAdmins({ kind: "payments", title: "Unmatched payment", body: event.reference || event.transactionId, href: "/admin/payments" });
      }
      await finishWebhook(event.id, "unmatched");
      await writePaymentAudit({ eventId: event.id, service: event.service, provider: event.provider, transactionId: event.transactionId, paymentReference: event.reference, eventType: event.type, result: "unmatched", ipAddress });
      return { ok: true as const, unmatched: true };
    }

    if (event.status === "paid") {
      const result = await confirmVerifiedPayment(payment, { amountPence: event.amountPence || payment.amountPence, currency: event.currency || payment.currency, transactionId: event.transactionId, email: event.email, source: "webhook", eventId: event.id });
      await finishWebhook(event.id, result.ok ? "processed" : result.message, payment.id);
      return result;
    }
    if (event.status === "failed" || event.status === "cancelled" || event.status === "expired") {
      const next = event.status === "expired" ? "expired" : event.status === "cancelled" ? "cancelled" : "failed";
      await updatePayment(payment.id, { status: next });
      const { failPaidService } = await import("./services");
      await failPaidService(payment, next);
      const subject = next === "expired" ? "Payment expired" : next === "cancelled" ? "Payment cancelled" : "Payment failed";
      await notifyUser(payment, subject, `Your payment could not be completed. The request is still saved. You can retry payment from Payments.`);
      await writePaymentAudit({ eventId: event.id, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, paymentReference: payment.paymentReference, eventType: event.type, previousStatus: payment.status, newStatus: next, result: "request_kept", ipAddress });
    } else if (event.status === "refunded" || event.status === "partially_refunded") {
      await updatePayment(payment.id, { status: event.status, refund_status: "refund_processed", refund_amount_pence: event.refundAmountPence });
      await notifyUser(payment, "Refund processed", `Your refund for ${paymentServiceLabel(payment.service)} has been processed.`);
      await writePaymentAudit({ eventId: event.id, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, paymentReference: payment.paymentReference, eventType: event.type, previousStatus: payment.status, newStatus: event.status, result: "refund_recorded", ipAddress });
    } else if (event.status.startsWith("chargeback")) {
      await updatePayment(payment.id, { status: event.status });
      await notifyAdmins({ kind: "payments", title: "Payment chargeback", body: payment.paymentReference, href: "/admin/payments", requestId: payment.requestId });
      await notifyUser(payment, "Chargeback update", `A chargeback update was recorded for ${paymentServiceLabel(payment.service)}.`);
      await writePaymentAudit({ eventId: event.id, userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, paymentReference: payment.paymentReference, eventType: event.type, previousStatus: payment.status, newStatus: event.status, result: "chargeback_recorded", ipAddress });
    }
    await finishWebhook(event.id, "processed", payment.id);
    return { ok: true as const };
  } catch (error) {
    await finishWebhook(event.id, error instanceof Error ? error.message : "failed");
    throw error;
  }
}

export async function reconcileSession(sessionId: string, source: string) {
  const payment = (await findPayment({ sessionId })) ?? (await findPayment({ transactionId: sessionId })) ?? (await findPayment({ reference: sessionId }));
  if (!payment) return { ok: false as const, message: "That payment could not be matched." };
  return reconcilePayment(payment, source);
}

export async function requestPlatformRefund(userId: string, paymentId: string) {
  const payment = await loadPayment(paymentId);
  if (!payment || payment.userId !== userId) return { ok: false as const, message: "That payment could not be found." };
  if (payment.status !== "paid") return { ok: false as const, message: "Only a paid payment can be refunded." };
  if (payment.refundStatus === "refund_requested" || payment.refundStatus === "refund_processed") {
    return { ok: false as const, message: "A refund is already in progress." };
  }
  await updatePayment(paymentId, { refund_status: "refund_requested" });
  await notifyUser(payment, "Refund requested", `Your refund request for ${paymentServiceLabel(payment.service)} has been received.`);
  await notifyAdmins({ kind: "payments", title: "Refund requested", body: payment.paymentReference, href: "/admin/payments", requestId: payment.requestId });
  await writePaymentAudit({ userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, paymentReference: payment.paymentReference, eventType: "refund_requested", previousStatus: payment.status, newStatus: payment.status, result: "member_request" });
  return { ok: true as const };
}

export async function updatePlatformChargeback(id: string, status: "chargeback_won" | "chargeback_lost", adminName: string) {
  const payment = await loadPayment(id);
  if (!payment) return { ok: false as const, message: "That payment could not be found." };
  await updatePayment(id, { status });
  await writePaymentAudit({ userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, transactionId: payment.transactionId, paymentReference: payment.paymentReference, eventType: "chargeback_updated", previousStatus: payment.status, newStatus: status, result: "admin", adminAction: adminName });
  return { ok: true as const };
}

export async function reconcilePayment(payment: PlatformPayment, source: string) {
  if (payment.provider === "demo" || payment.transactionId.startsWith("DEMO-")) {
    if (payment.status === "paid") return { ok: true as const };
    return { ok: false as const, message: "Complete the demo payment first." };
  }
  if (!payment.providerSessionId) return { ok: false as const, message: "No provider session to reconcile." };
  const remote = await retrieveProviderPayment(payment.provider, payment.providerSessionId);
  if (!remote) {
    await updatePayment(payment.id, { reconciliation_status: "mismatch" });
    return { ok: false as const, message: "The provider record could not be retrieved." };
  }
  if (remote.paid && payment.status !== "paid") {
    return confirmVerifiedPayment(payment, { amountPence: remote.amountPence || payment.amountPence, currency: remote.currency, transactionId: remote.transactionId, email: remote.email, source });
  }
  if (remote.expired && payment.status !== "paid") {
    await updatePayment(payment.id, { status: "expired" });
    await notifyUser(payment, "Payment expired", "Your payment link expired. You can generate a new payment link from Payments.");
    return { ok: true as const };
  }
  if (payment.status === "paid" && (!remote.paid || remote.amountPence !== payment.amountPence || remote.currency !== payment.currency)) {
    await updatePayment(payment.id, { reconciliation_status: "mismatch" });
    return { ok: false as const, message: "The provider record does not match." };
  }
  if (payment.status === "paid") await updatePayment(payment.id, { reconciliation_status: payment.duplicate ? "duplicate" : "matched" });
  return { ok: true as const };
}

export async function reconcileOpenPayments() {
  const payments = await listPayments();
  let mismatches = 0;
  for (const payment of payments.filter((item) => ["payment_processing", "payment_pending", "paid"].includes(item.status)).slice(0, 100)) {
    const result = await reconcilePayment(payment, "reconciliation");
    if (!result.ok) mismatches += 1;
  }
  return { checked: payments.length, mismatches };
}

export async function refundPlatformPayment(id: string, adminName: string) {
  const payment = await loadPayment(id);
  if (!payment) return { ok: false as const, message: "That payment could not be found." };
  if (payment.status !== "paid" && !payment.duplicate) return { ok: false as const, message: "Only a paid payment can be refunded." };
  const refunded = payment.provider === "demo" || payment.transactionId.startsWith("DEMO-")
    ? { ok: true as const }
    : await refundProviderPayment(payment.provider, payment.transactionId);
  if (!refunded.ok) return refunded;
  await updatePayment(id, { refund_status: "refund_approved" });
  await writePaymentAudit({ userId: payment.userId, requestId: payment.requestId, service: payment.service, provider: payment.provider, transactionId: payment.transactionId, paymentReference: payment.paymentReference, eventType: "refund_started", previousStatus: payment.status, newStatus: payment.status, result: "provider_refund", adminAction: adminName });
  return { ok: true as const };
}

export async function linkUnmatchedPlatformPayment(paymentId: string, requestId: string, service: string) {
  const payment = await loadPayment(paymentId);
  if (!payment) return { ok: false as const, message: "That payment could not be found." };
  await updatePayment(paymentId, { request_id: requestId, service, unmatched: false, reconciliation_status: "matched" });
  const linked = await loadPayment(paymentId);
  if (linked?.status === "paid") {
    const { fulfillPaidService } = await import("./services");
    await fulfillPaidService(linked, linked.transactionId);
  }
  return { ok: true as const };
}
