import { randomBytes } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { paymentsReady, stripeClient } from "@/lib/pickup/payments";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { cvPricePence } from "./catalog";
import { loadCvRequest, notifyMember, writeAudit } from "./store";

export async function updateCvChargeback(paymentId: string, status: "chargeback_won" | "chargeback_lost") {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The chargeback could not be updated." };
  const { data } = await supabase.from("cv_payments").select("*").eq("id", paymentId).maybeSingle();
  if (!data) return { ok: false as const, message: "That payment could not be found." };
  await supabase.from("cv_payments").update({ status, updated_at: new Date().toISOString() }).eq("id", paymentId);
  if (data.request_id) {
    await supabase.from("cv_requests").update({
      chargeback_status: status,
      payment_status: status,
      status: status === "chargeback_won" ? "paid" : "cancelled",
      updated_at: new Date().toISOString(),
    }).eq("id", data.request_id);
  }
  await writeAudit({ userId: data.user_id, requestId: data.request_id, paymentId, eventType: "chargeback_updated", eventSource: "system", previousStatus: String(data.status), newStatus: status });
  return { ok: true as const };
}

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function paymentWriter() {
  return createServiceClient();
}

function paymentId() {
  return `CVP-${randomBytes(6).toString("hex").toUpperCase()}`;
}

function receiptNumber() {
  return `CVR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function startCvPayment(user: { id: string; email: string }, requestId: string) {
  const request = await loadCvRequest(requestId);
  if (!request || request.userId !== user.id) return { ok: false as const, message: "That request could not be found." };
  if (request.status === "cancelled") return { ok: false as const, message: "This request was cancelled." };
  if (request.paymentStatus === "paid") return { ok: false as const, message: "This request is already paid." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "Payment could not be started." };
  const existing = request.payments.find((item) => item.status === "payment_pending" || item.status === "processing" || item.status === "failed");
  const id = existing?.id ?? paymentId();
  if (!existing) {
    const { error } = await supabase.from("cv_payments").insert({
      id,
      request_id: request.id,
      user_id: user.id,
      email: user.email.toLowerCase(),
      amount_pence: cvPricePence,
      currency: "gbp",
      status: "payment_pending",
    });
    if (error) return { ok: false as const, message: error.message };
  }
  await writeAudit({ userId: user.id, requestId: request.id, paymentId: id, eventType: "payment_started", eventSource: "system", previousStatus: request.paymentStatus, newStatus: request.paymentStatus || "payment_pending" });
  return { ok: true as const, paymentId: id, request };
}

export async function createCvCheckout(user: { id: string; email: string }, requestId: string, origin: string) {
  const started = await startCvPayment(user, requestId);
  if (!started.ok) return started;
  const stripe = stripeClient();
  if (!stripe || !paymentsReady()) {
    const supabase = await db();
    await supabase?.from("cv_payments").update({ status: "payment_pending", updated_at: new Date().toISOString() }).eq("id", started.paymentId);
    await supabase?.from("cv_requests").update({ status: "payment_pending", payment_status: "payment_pending", updated_at: new Date().toISOString() }).eq("id", requestId);
    return { ok: true as const, mode: "unavailable" as const, message: "Card payment is not available right now. Your request is saved as Payment Pending." };
  }
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: user.email,
    client_reference_id: started.paymentId,
    metadata: { cvPaymentId: started.paymentId, cvRequestId: requestId },
    payment_intent_data: { metadata: { cvPaymentId: started.paymentId, cvRequestId: requestId } },
    success_url: `${origin}/uk-cv-assistant/pay/${requestId}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/uk-cv-assistant/pay/${requestId}?cancelled=1`,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "gbp",
        unit_amount: cvPricePence,
        product_data: { name: "UK CV Assistant", description: "Professional UK-standard CV" },
      },
    }],
  });
  if (!session.url) return { ok: false as const, message: "Payment could not start." };
  const supabase = await db();
  await supabase?.from("cv_payments").update({ status: "processing", stripe_session_id: session.id, transaction_reference: session.id, updated_at: new Date().toISOString() }).eq("id", started.paymentId);
  await supabase?.from("cv_requests").update({ payment_status: "processing", updated_at: new Date().toISOString() }).eq("id", requestId);
  return { ok: true as const, mode: "stripe" as const, url: session.url };
}

export async function markCvPaymentFailed(paymentId: string, reason: string, source: string) {
  const supabase = paymentWriter() ?? (await db());
  if (!supabase) return;
  const { data } = await supabase.from("cv_payments").select("*").eq("id", paymentId).maybeSingle();
  if (!data || data.status === "paid") return;
  await supabase.from("cv_payments").update({ status: "failed", failed_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", paymentId);
  if (data.request_id) {
    await supabase.from("cv_requests").update({ status: "payment_pending", payment_status: "payment_pending", updated_at: new Date().toISOString() }).eq("id", data.request_id);
    const request = await loadCvRequest(String(data.request_id));
    if (request) await notifyMember(request.userId, request.email, "Payment Failed", "Your payment could not be completed. Please try again or choose another payment method.", `/uk-cv-assistant/pay/${request.id}`);
  }
  await writeAudit({ userId: data.user_id, requestId: data.request_id, paymentId, eventType: "payment_failed", eventSource: source, previousStatus: String(data.status), newStatus: "failed", adminAction: reason });
}

export async function markCvPaid(input: {
  paymentId: string;
  sessionId?: string;
  paymentIntent?: string;
  method?: string;
  amountPence?: number;
  currency?: string;
  source: string;
}) {
  const supabase = paymentWriter();
  if (!supabase) return { ok: false as const, message: "Payment could not be confirmed." };
  const { data } = await supabase.from("cv_payments").select("*").eq("id", input.paymentId).maybeSingle();
  if (!data) {
    await supabase.from("cv_payments").insert({
      id: input.paymentId,
      amount_pence: input.amountPence ?? cvPricePence,
      currency: input.currency ?? "gbp",
      status: "paid",
      unmatched: true,
      reconciliation_status: "unmatched",
      stripe_session_id: input.sessionId ?? null,
      stripe_payment_intent: input.paymentIntent ?? null,
      transaction_reference: input.sessionId || input.paymentIntent || input.paymentId,
      paid_at: new Date().toISOString(),
    });
    await notifyAdmins({ kind: "cv", title: "Unmatched CV payment", body: input.paymentId, href: "/admin/cv-payments" });
    return { ok: false as const, message: "Payment recorded as unmatched." };
  }
  if (data.status === "paid") return { ok: true as const, duplicate: true };
  if ((input.amountPence ?? cvPricePence) !== cvPricePence || (input.currency ?? "gbp").toLowerCase() !== "gbp") {
    await supabase.from("cv_payments").update({ reconciliation_status: "mismatch", updated_at: new Date().toISOString() }).eq("id", input.paymentId);
    await notifyAdmins({ kind: "cv", title: "CV payment mismatch", body: input.paymentId, href: "/admin/cv-payments" });
    return { ok: false as const, message: "The payment amount or currency did not match." };
  }
  const paidPayments = data.request_id
    ? await supabase.from("cv_payments").select("id").eq("request_id", data.request_id).eq("status", "paid")
    : { data: [] };
  const duplicate = (paidPayments.data ?? []).length > 0;
  const receipt = receiptNumber();
  await supabase.from("cv_payments").update({
    status: "paid",
    method: input.method ?? data.method ?? "card",
    stripe_session_id: input.sessionId ?? data.stripe_session_id,
    stripe_payment_intent: input.paymentIntent ?? data.stripe_payment_intent,
    transaction_reference: input.sessionId || input.paymentIntent || data.transaction_reference,
    receipt_number: receipt,
    paid_at: new Date().toISOString(),
    duplicate,
    reconciliation_status: duplicate ? "duplicate" : "matched",
    updated_at: new Date().toISOString(),
  }).eq("id", input.paymentId);
  if (data.request_id && !duplicate) {
    await supabase.from("cv_requests").update({
      status: "paid",
      payment_status: "paid",
      paid_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", data.request_id);
    const request = await loadCvRequest(String(data.request_id));
    if (request) {
      await notifyMember(request.userId, request.email, "Payment Successful", "Thank you! Your payment has been received successfully. Our CV specialists are now reviewing your request.", `/uk-cv-assistant/requests/${request.id}`);
      await sendReceipt(request.email, request.reference, receipt);
      await notifyAdmins({ kind: "cv", title: `UK CV request ${request.reference}`, body: request.jobTitle, href: "/admin/cv", requestId: request.id });
    }
  }
  if (duplicate) await notifyAdmins({ kind: "cv", title: "Duplicate CV payment", body: input.paymentId, href: "/admin/cv-payments" });
  await writeAudit({
    userId: data.user_id,
    requestId: data.request_id,
    paymentId: input.paymentId,
    transactionReference: input.sessionId || input.paymentIntent || "",
    eventType: duplicate ? "duplicate_payment" : "payment_paid",
    eventSource: input.source,
    previousStatus: String(data.status),
    newStatus: "paid",
  });
  return { ok: true as const, duplicate };
}

async function sendReceipt(email: string, reference: string, receipt: string) {
  if (!email) return;
  const { sendPartnerMail } = await import("@/lib/partner/mail");
  await sendPartnerMail(email, "UK CV Assistant payment receipt", `Receipt ${receipt}. Request ${reference}. Amount £3.00. Currency GBP. Status Paid.`);
}

export async function reconcileCvSession(sessionId: string, source: string) {
  const stripe = stripeClient();
  if (!stripe) return { ok: false as const, message: "Payment has not been confirmed yet." };
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const paymentId = session.metadata?.cvPaymentId || session.client_reference_id || "";
  if (!paymentId) return { ok: false as const, message: "That payment could not be matched." };
  if (session.payment_status !== "paid") {
    if (session.status === "expired") await markCvPaymentFailed(paymentId, "expired", source);
    return { ok: false as const, message: "Payment has not been confirmed yet." };
  }
  return markCvPaid({
    paymentId,
    sessionId: session.id,
    paymentIntent: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
    method: session.payment_method_types?.[0] ?? "card",
    amountPence: session.amount_total ?? undefined,
    currency: session.currency ?? "gbp",
    source,
  });
}

export async function rememberWebhook(id: string, eventType: string) {
  const supabase = createServiceClient();
  if (!supabase) return { duplicate: false, stored: false };
  const existing = await supabase.from("cv_webhook_events").select("id").eq("id", id).maybeSingle();
  if (existing.data) return { duplicate: true, stored: true };
  const inserted = await supabase.from("cv_webhook_events").insert({ id, event_type: eventType, result: "received" });
  if (inserted.error) return { duplicate: true, stored: false };
  return { duplicate: false, stored: true };
}

export async function finishWebhook(id: string, result: string) {
  const supabase = createServiceClient();
  await supabase?.from("cv_webhook_events").update({ result }).eq("id", id);
}

export async function handleCvStripeEvent(event: { id: string; type: string; data: { object: Record<string, unknown> } }) {
  const seen = await rememberWebhook(event.id, event.type);
  if (seen.duplicate) return { ok: true as const, duplicate: true };
  const object = event.data.object;
  const metadata = (object.metadata ?? {}) as Record<string, string>;
  const paymentId = metadata.cvPaymentId || String(object.client_reference_id ?? "");
  try {
    if (event.type === "checkout.session.completed" && paymentId && object.payment_status === "paid") {
      await markCvPaid({
        paymentId,
        sessionId: String(object.id ?? ""),
        paymentIntent: typeof object.payment_intent === "string" ? object.payment_intent : "",
        amountPence: typeof object.amount_total === "number" ? object.amount_total : cvPricePence,
        currency: String(object.currency ?? "gbp"),
        source: "webhook",
      });
    } else if (event.type === "checkout.session.expired" && paymentId) {
      await markCvPaymentFailed(paymentId, "expired", "webhook");
    } else if (event.type === "payment_intent.payment_failed") {
      const intentId = String(object.id ?? "");
      const failedId = paymentId || "";
      if (failedId) {
        await markCvPaymentFailed(failedId, "failed", "webhook");
      } else {
        const supabase = await db();
        const { data } = supabase ? await supabase.from("cv_payments").select("id").eq("stripe_payment_intent", intentId).maybeSingle() : { data: null };
        if (data?.id) await markCvPaymentFailed(String(data.id), "failed", "webhook");
      }
    } else if (event.type === "checkout.session.async_payment_failed" && paymentId) {
      await markCvPaymentFailed(paymentId, "failed", "webhook");
    } else if (event.type === "charge.refunded" || event.type === "charge.refund.updated") {
      await applyRefundWebhook(object);
    } else if (event.type.startsWith("charge.dispute.")) {
      await applyChargeback(event.type, object);
    }
    await finishWebhook(event.id, "processed");
    return { ok: true as const, duplicate: false };
  } catch (error) {
    await finishWebhook(event.id, error instanceof Error ? error.message : "failed");
    throw error;
  }
}

async function applyRefundWebhook(object: Record<string, unknown>) {
  const intent = typeof object.payment_intent === "string" ? object.payment_intent : "";
  const supabase = await db();
  if (!supabase || !intent) return;
  const { data } = await supabase.from("cv_payments").select("*").eq("stripe_payment_intent", intent).maybeSingle();
  if (!data) return;
  const refunded = Number(object.amount_refunded ?? 0);
  const amount = Number(object.amount ?? data.amount_pence);
  const partial = refunded > 0 && refunded < amount;
  await supabase.from("cv_payments").update({
    status: partial ? "partially_refunded" : "refunded",
    refund_status: "refund_processed",
    refund_amount_pence: refunded,
    refunded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", data.id);
  if (data.request_id) {
    await supabase.from("cv_requests").update({ refund_status: "refund_processed", payment_status: partial ? "partially_refunded" : "refunded", updated_at: new Date().toISOString() }).eq("id", data.request_id);
    await supabase.from("cv_refunds").update({ status: "refund_processed", updated_at: new Date().toISOString() }).eq("request_id", data.request_id).in("status", ["refund_approved", "refund_requested", "under_review"]);
    const request = await loadCvRequest(String(data.request_id));
    if (request) await notifyMember(request.userId, request.email, "Refund Approved", "Your refund request has been approved. Your refund will be processed back to your original payment method.");
  }
  await writeAudit({ userId: data.user_id, requestId: data.request_id, paymentId: String(data.id), transactionReference: intent, eventType: "refund_processed", eventSource: "webhook", previousStatus: String(data.status), newStatus: partial ? "partially_refunded" : "refunded" });
}

async function applyChargeback(type: string, object: Record<string, unknown>) {
  const intent = typeof object.payment_intent === "string" ? object.payment_intent : "";
  const supabase = await db();
  if (!supabase || !intent) return;
  const { data } = await supabase.from("cv_payments").select("*").eq("stripe_payment_intent", intent).maybeSingle();
  if (!data) return;
  const status = type.endsWith(".closed")
    ? object.status === "won" ? "chargeback_won" : "chargeback_lost"
    : "chargeback_under_review";
  await supabase.from("cv_payments").update({ status, updated_at: new Date().toISOString() }).eq("id", data.id);
  if (data.request_id) {
    await supabase.from("cv_requests").update({
      chargeback_status: status,
      ...(status === "chargeback_under_review" ? { status: "chargeback_under_review" } : {}),
      payment_status: status,
      updated_at: new Date().toISOString(),
    }).eq("id", data.request_id);
    await notifyAdmins({ kind: "cv", title: "CV payment chargeback", body: String(data.id), href: "/admin/cv-payments", requestId: String(data.request_id) });
  }
  await writeAudit({ userId: data.user_id, requestId: data.request_id, paymentId: String(data.id), transactionReference: intent, eventType: type, eventSource: "webhook", previousStatus: String(data.status), newStatus: status });
}

export async function processCvRefund(paymentId: string) {
  const stripe = stripeClient();
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The refund could not be processed." };
  const { data } = await supabase.from("cv_payments").select("*").eq("id", paymentId).maybeSingle();
  if (!data) return { ok: false as const, message: "That payment could not be found." };
  if (stripe && data.stripe_payment_intent) {
    await stripe.refunds.create({ payment_intent: String(data.stripe_payment_intent) });
    return { ok: true as const };
  }
  await supabase.from("cv_payments").update({
    status: "refunded",
    refund_status: "refund_processed",
    refund_amount_pence: data.amount_pence,
    refunded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", paymentId);
  return { ok: true as const };
}

export async function reconcileOpenCvPayments() {
  const supabase = await db();
  const stripe = stripeClient();
  if (!supabase) return { checked: 0, mismatches: 0 };
  const { data } = await supabase.from("cv_payments").select("*").in("status", ["processing", "payment_pending", "paid"]).order("created_at", { ascending: false }).limit(100);
  let mismatches = 0;
  for (const payment of data ?? []) {
    if (stripe && payment.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(String(payment.stripe_session_id)).catch(() => null);
      if (session?.payment_status === "paid" && payment.status !== "paid") {
        await markCvPaid({ paymentId: String(payment.id), sessionId: session.id, amountPence: session.amount_total ?? undefined, currency: session.currency ?? "gbp", source: "reconciliation" });
      } else if (payment.status === "paid" && session && (session.amount_total !== cvPricePence || session.currency !== "gbp")) {
        mismatches += 1;
        await supabase.from("cv_payments").update({ reconciliation_status: "mismatch", updated_at: new Date().toISOString() }).eq("id", payment.id);
      } else if (payment.status === "paid") {
        await supabase.from("cv_payments").update({ reconciliation_status: payment.duplicate ? "duplicate" : "matched", updated_at: new Date().toISOString() }).eq("id", payment.id);
      }
    }
  }
  return { checked: (data ?? []).length, mismatches };
}

export async function linkUnmatchedPayment(paymentId: string, requestId: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The payment could not be linked." };
  const request = await loadCvRequest(requestId, true);
  if (!request) return { ok: false as const, message: "That request could not be found." };
  const { error } = await supabase.from("cv_payments").update({
    request_id: requestId,
    user_id: request.userId,
    email: request.email,
    unmatched: false,
    reconciliation_status: "matched",
    updated_at: new Date().toISOString(),
  }).eq("id", paymentId);
  if (error) return { ok: false as const, message: error.message };
  const { data } = await supabase.from("cv_payments").select("*").eq("id", paymentId).maybeSingle();
  if (data?.status === "paid") {
    if (request.paymentStatus !== "paid") {
      await supabase.from("cv_requests").update({
        status: "paid",
        payment_status: "paid",
        paid_at: data.paid_at ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", requestId);
      await notifyMember(request.userId, request.email, "Payment Successful", "Thank you! Your payment has been received successfully. Our CV specialists are now reviewing your request.", `/uk-cv-assistant/requests/${request.id}`);
    }
    return { ok: true as const };
  }
  await markCvPaid({ paymentId, source: "admin" });
  return { ok: true as const };
}
