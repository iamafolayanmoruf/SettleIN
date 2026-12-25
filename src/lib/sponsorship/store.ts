import { randomBytes, randomUUID } from "node:crypto";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export type SponsorshipPayment = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  amountPence: number;
  status: string;
  stripeSessionId: string;
  paidAt: string;
  createdAt: string;
};

export type SponsorshipCode = {
  id: string;
  code: string;
  userId: string;
  paymentId: string;
  usedAt: string;
  createdAt: string;
};

export type SponsorshipUpdate = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
};

function money(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

export function formatPrice(pence: number) {
  return money(pence);
}

export async function readSponsorshipPrice() {
  const admin = createServiceClient();
  const supabase = admin ?? (await createSupabaseServer());
  if (!supabase) return 0;
  const { data } = await supabase.from("sponsorship_settings").select("price_pence").eq("id", 1).maybeSingle();
  return typeof data?.price_pence === "number" ? data.price_pence : 0;
}

export async function writeSponsorshipPrice(pricePence: number) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return false;
  const { error } = await admin.from("sponsorship_settings").upsert({ id: 1, price_pence: pricePence, updated_at: new Date().toISOString() });
  return !error;
}

function paymentFrom(row: Record<string, unknown>): SponsorshipPayment {
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    status: String(row.status ?? ""),
    stripeSessionId: String(row.stripe_session_id ?? ""),
    paidAt: String(row.paid_at ?? ""),
    createdAt: String(row.created_at ?? ""),
  };
}

export async function listSponsorshipPayments() {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return [] as SponsorshipPayment[];
  const { data } = await admin.from("sponsorship_payments").select("*").order("created_at", { ascending: false });
  return (data ?? []).map((row) => paymentFrom(row as Record<string, unknown>));
}

export async function latestPaymentFor(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.from("sponsorship_payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data ? paymentFrom(data as Record<string, unknown>) : null;
}

export async function createSponsorshipPayment(input: { userId: string; email: string; fullName: string; amountPence: number }) {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const row = {
    id: randomUUID(),
    user_id: input.userId,
    email: input.email.toLowerCase(),
    full_name: input.fullName.slice(0, 160),
    amount_pence: input.amountPence,
    status: "awaiting_payment",
  };
  const { error } = await supabase.from("sponsorship_payments").insert(row);
  if (error) return null;
  return paymentFrom(row);
}

export async function markSponsorshipPaid(id: string, sessionId: string | null) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return null;
  const { data } = await admin.from("sponsorship_payments").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  if (data.status === "paid") return paymentFrom(data as Record<string, unknown>);
  const { data: updated, error } = await admin.from("sponsorship_payments").update({
    status: "paid",
    paid_at: new Date().toISOString(),
    stripe_session_id: sessionId,
  }).eq("id", id).select("*").maybeSingle();
  if (error || !updated) return null;
  return paymentFrom(updated as Record<string, unknown>);
}

export async function saveStripeSession(id: string, sessionId: string) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return;
  await admin.from("sponsorship_payments").update({ stripe_session_id: sessionId }).eq("id", id);
}

function newCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  const chars = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]);
  return `RSE-${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}

export async function issueSponsorshipCode(paymentId: string) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return { ok: false as const, message: "The code could not be saved." };
  const { data: payment } = await admin.from("sponsorship_payments").select("*").eq("id", paymentId).maybeSingle();
  if (!payment) return { ok: false as const, message: "That payment could not be found." };
  if (payment.status !== "paid") return { ok: false as const, message: "Mark the payment as paid before giving a code." };
  const { data: existing } = await admin.from("sponsorship_codes").select("*").eq("payment_id", paymentId).maybeSingle();
  if (existing) return { ok: true as const, code: String(existing.code), already: true };
  const code = newCode();
  const { error } = await admin.from("sponsorship_codes").insert({
    id: randomUUID(),
    code,
    user_id: payment.user_id,
    payment_id: paymentId,
  });
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const, code, already: false };
}

export async function listSponsorshipCodes() {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return [] as SponsorshipCode[];
  const { data } = await admin.from("sponsorship_codes").select("*").order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    id: String(row.id ?? ""),
    code: String(row.code ?? ""),
    userId: String(row.user_id ?? ""),
    paymentId: String(row.payment_id ?? ""),
    usedAt: String(row.used_at ?? ""),
    createdAt: String(row.created_at ?? ""),
  }));
}

export async function hasSponsorshipAccess(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return false;
  const { data } = await supabase.from("sponsorship_access").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data?.user_id);
}

export async function redeemSponsorshipCode(code: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return "The code could not be checked.";
  const { data, error } = await supabase.rpc("redeem_sponsorship_code", { input_code: code });
  if (error) return error.message;
  return typeof data === "string" ? data : "The code could not be checked.";
}

export async function listSponsorshipUpdates() {
  const supabase = (await createSupabaseServer()) ?? createServiceClient();
  if (!supabase) return [] as SponsorshipUpdate[];
  const { data } = await supabase.from("sponsorship_updates").select("*").order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    id: String(row.id ?? ""),
    title: String(row.title ?? ""),
    body: String(row.body ?? ""),
    createdAt: String(row.created_at ?? ""),
  }));
}

export async function addSponsorshipUpdate(title: string, body: string) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return false;
  const { error } = await admin.from("sponsorship_updates").insert({ id: randomUUID(), title: title.slice(0, 160), body: body.slice(0, 4000) });
  return !error;
}
