import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { PaymentProviderId, PaymentServiceId, PaymentStatus } from "./catalog";

export type PlatformPayment = {
  id: string;
  userId: string | null;
  email: string;
  fullName: string;
  service: string;
  requestId: string;
  amountPence: number;
  currency: string;
  status: string;
  provider: string;
  paymentReference: string;
  transactionId: string;
  providerSessionId: string;
  receiptNumber: string;
  refundStatus: string;
  refundAmountPence: number;
  duplicate: boolean;
  unmatched: boolean;
  reconciliationStatus: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PlatformWebhookEvent = { id: string; provider: string; eventType: string; paymentId: string; result: string; createdAt: string };
export type PlatformAudit = Record<string, unknown>;

function mapPayment(row: Record<string, unknown>): PlatformPayment {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    service: String(row.service ?? ""),
    requestId: String(row.request_id ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    currency: String(row.currency ?? "gbp"),
    status: String(row.status ?? ""),
    provider: String(row.provider ?? ""),
    paymentReference: String(row.payment_reference ?? ""),
    transactionId: String(row.transaction_id ?? ""),
    providerSessionId: String(row.provider_session_id ?? ""),
    receiptNumber: String(row.receipt_number ?? ""),
    refundStatus: String(row.refund_status ?? ""),
    refundAmountPence: Number(row.refund_amount_pence ?? 0),
    duplicate: Boolean(row.duplicate),
    unmatched: Boolean(row.unmatched),
    reconciliationStatus: String(row.reconciliation_status ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export async function paymentDb() {
  return createServiceClient() ?? (await createSupabaseServer());
}

export function paymentWriter() {
  return createServiceClient();
}

export async function insertPayment(row: {
  id: string;
  userId?: string | null;
  email: string;
  fullName?: string;
  service: PaymentServiceId | string;
  requestId: string;
  amountPence: number;
  currency?: string;
  provider: PaymentProviderId;
  paymentReference: string;
}) {
  const supabase = paymentWriter() ?? (await paymentDb());
  if (!supabase) return { ok: false as const, message: "The payment could not be saved." };
  const { error } = await supabase.from("platform_payments").insert({
    id: row.id,
    user_id: row.userId ?? null,
    email: row.email.toLowerCase(),
    full_name: row.fullName ?? "",
    service: row.service,
    request_id: row.requestId,
    amount_pence: row.amountPence,
    currency: row.currency ?? "gbp",
    status: "payment_pending",
    provider: row.provider,
    payment_reference: row.paymentReference,
  });
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function updatePayment(id: string, patch: Record<string, unknown>) {
  const supabase = paymentWriter() ?? (await paymentDb());
  if (!supabase) return false;
  const { error } = await supabase.from("platform_payments").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

export async function loadPayment(id: string) {
  const supabase = await paymentDb();
  if (!supabase) return null;
  const { data } = await supabase.from("platform_payments").select("*").eq("id", id).maybeSingle();
  return data ? mapPayment(data as Record<string, unknown>) : null;
}

export async function findPayment(query: { reference?: string; sessionId?: string; transactionId?: string; requestId?: string; service?: string }) {
  const supabase = await paymentDb();
  if (!supabase) return null;
  let builder = supabase.from("platform_payments").select("*");
  if (query.reference) builder = builder.eq("payment_reference", query.reference);
  else if (query.sessionId) builder = builder.eq("provider_session_id", query.sessionId);
  else if (query.transactionId) builder = builder.eq("transaction_id", query.transactionId);
  else if (query.requestId && query.service) builder = builder.eq("request_id", query.requestId).eq("service", query.service);
  else return null;
  const { data } = await builder.order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data ? mapPayment(data as Record<string, unknown>) : null;
}

export async function listPayments(userId?: string) {
  const supabase = userId ? await createSupabaseServer() : await paymentDb();
  if (!supabase) return [] as PlatformPayment[];
  let builder = supabase.from("platform_payments").select("*").order("created_at", { ascending: false });
  if (userId) builder = builder.eq("user_id", userId);
  const { data } = await builder.limit(300);
  return (data ?? []).map((row) => mapPayment(row as Record<string, unknown>));
}

export async function rememberWebhook(id: string, provider: string, eventType: string) {
  const supabase = paymentWriter();
  if (!supabase) return { duplicate: false, stored: false };
  const existing = await supabase.from("platform_webhook_events").select("id").eq("id", id).maybeSingle();
  if (existing.data) return { duplicate: true, stored: true };
  const inserted = await supabase.from("platform_webhook_events").insert({ id, provider, event_type: eventType, result: "received" });
  if (inserted.error) return { duplicate: true, stored: false };
  return { duplicate: false, stored: true };
}

export async function finishWebhook(id: string, result: string, paymentId?: string) {
  const supabase = paymentWriter();
  await supabase?.from("platform_webhook_events").update({ result, payment_id: paymentId ?? null }).eq("id", id);
}

export async function listWebhookEvents() {
  const supabase = await paymentDb();
  if (!supabase) return [] as PlatformWebhookEvent[];
  const { data } = await supabase.from("platform_webhook_events").select("*").order("created_at", { ascending: false }).limit(150);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    provider: String(row.provider ?? ""),
    eventType: String(row.event_type ?? ""),
    paymentId: String(row.payment_id ?? ""),
    result: String(row.result ?? ""),
    createdAt: String(row.created_at ?? ""),
  }));
}

export async function writePaymentAudit(input: {
  eventId?: string;
  userId?: string | null;
  requestId?: string;
  service?: string;
  provider?: string;
  transactionId?: string;
  paymentReference?: string;
  eventType: string;
  previousStatus?: string;
  newStatus?: string;
  result?: string;
  adminAction?: string;
  ipAddress?: string;
}) {
  const supabase = paymentWriter() ?? (await paymentDb());
  if (!supabase) return;
  await supabase.from("platform_payment_audits").insert({
    event_id: input.eventId ?? "",
    user_id: input.userId ?? null,
    request_id: input.requestId ?? "",
    service: input.service ?? "",
    provider: input.provider ?? "",
    transaction_id: input.transactionId ?? "",
    payment_reference: input.paymentReference ?? "",
    event_type: input.eventType,
    previous_status: input.previousStatus ?? "",
    new_status: input.newStatus ?? "",
    result: input.result ?? "",
    admin_action: input.adminAction ?? "",
    ip_address: input.ipAddress ?? "",
  });
}

export async function listPaymentAudits(userId?: string) {
  const supabase = userId ? await createSupabaseServer() : await paymentDb();
  if (!supabase) return [] as PlatformAudit[];
  let builder = supabase.from("platform_payment_audits").select("*").order("created_at", { ascending: false }).limit(200);
  if (userId) builder = builder.eq("user_id", userId);
  const { data } = await builder;
  return (data ?? []) as PlatformAudit[];
}

export async function paidSibling(payment: PlatformPayment) {
  const supabase = await paymentDb();
  if (!supabase || !payment.requestId) return false;
  const { data } = await supabase.from("platform_payments").select("id").eq("service", payment.service).eq("request_id", payment.requestId).eq("status", "paid").neq("id", payment.id);
  return (data ?? []).length > 0;
}

export type { PaymentStatus };
