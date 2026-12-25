import { loadAnyStay, saveStay, tellSupport } from "@/lib/accommodation/workflow-store";
import { formatPounds, markPaid as markStayPaid, optionTotal, selectedOption } from "@/lib/accommodation/workflow";
import { markAssistantPaid } from "@/lib/assistance/store";
import { markCleaningPaid } from "@/lib/cleaning/store";
import { markCvPaid, markCvPaymentFailed } from "@/lib/cv/payments";
import { markDocumentPaid } from "@/lib/documents/store";
import { markPaid as markPickupPaid } from "@/lib/pickup/payments";
import { markPickupTipPaid } from "@/lib/pickup/tracking";
import { markItSupportPaid, markItSupportQuotePaid } from "@/lib/it-support/store";
import { markRemovalsPaid } from "@/lib/removals/workflow";
import { markSponsorshipPaid } from "@/lib/sponsorship/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { PlatformPayment } from "./store";

async function cvPaymentId(payment: PlatformPayment) {
  if (payment.requestId.startsWith("CVP-")) return payment.requestId;
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return payment.requestId;
  const { data } = await supabase.from("cv_payments").select("id").eq("request_id", payment.requestId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.id ? String(data.id) : payment.requestId;
}

export async function fulfillPaidService(payment: PlatformPayment, transactionId: string) {
  if (payment.service === "uk_cv_assistant") {
    return markCvPaid({
      paymentId: await cvPaymentId(payment),
      sessionId: payment.providerSessionId,
      paymentIntent: transactionId,
      amountPence: payment.amountPence,
      currency: payment.currency,
      source: "webhook",
    });
  }
  if (payment.service === "airport_pickup") {
    const booking = await markPickupPaid(payment.requestId, payment.providerSessionId || transactionId, payment.provider === "demo" ? "Demo payment" : payment.provider);
    return booking ? { ok: true as const } : { ok: false as const, message: "The pickup booking could not be confirmed." };
  }
  if (payment.service === "airport_pickup_tip") {
    const tipped = await markPickupTipPaid(payment.requestId);
    return tipped.ok ? { ok: true as const } : { ok: false as const, message: tipped.message };
  }
  if (payment.service === "accommodation") {
    const stay = await loadAnyStay(payment.requestId);
    if (!stay) return { ok: false as const, message: "The accommodation request could not be found." };
    if (stay.workflow.payment.status === "paid") return { ok: true as const };
    const result = markStayPaid(stay.workflow, stay.fullName || "You", transactionId, payment.provider);
    if ("error" in result && result.error) return { ok: false as const, message: result.error };
    const option = selectedOption(stay.workflow);
    await saveStay(stay, result.workflow!, { subject: "Payment received", body: "The support team will confirm your payment. You will get a receipt by email once it is confirmed." });
    await tellSupport("Payment received — confirm to complete", `${stay.fullName} paid for accommodation in ${stay.city}. Confirm the payment to complete the request.`, stay.id);
    if (option) await tellSupport("Accommodation payment completed", `${stay.fullName} · ${option.name} · ${formatPounds(optionTotal(option))}`, stay.id);
    return { ok: true as const };
  }
  if (payment.service === "document_translation") {
    const paid = await markDocumentPaid(payment.requestId, payment.providerSessionId || transactionId);
    return paid.ok ? { ok: true as const } : { ok: false as const, message: paid.message };
  }
  if (payment.service === "removals") {
    const paid = await markRemovalsPaid(payment.requestId);
    return paid.ok ? { ok: true as const } : { ok: false as const, message: paid.message };
  }
  if (payment.service === "cleaning") {
    const paid = await markCleaningPaid(payment.requestId, payment.providerSessionId || transactionId);
    return paid.ok ? { ok: true as const } : { ok: false as const, message: paid.message };
  }
  if (payment.service === "personal_assistant") {
    const paid = await markAssistantPaid(payment.requestId, payment.providerSessionId || transactionId);
    return paid.ok ? { ok: true as const } : { ok: false as const, message: paid.message };
  }
  if (payment.service === "remote_it_support") {
    const paid = payment.requestId.startsWith("quote_")
      ? await markItSupportQuotePaid(payment.requestId.slice("quote_".length), payment.providerSessionId || transactionId)
      : await markItSupportPaid(payment.requestId, payment.providerSessionId || transactionId);
    return paid.ok ? { ok: true as const } : { ok: false as const, message: paid.message };
  }
  if (payment.service === "sponsorship" || payment.service === "remote_software") {
    const paid = await markSponsorshipPaid(payment.requestId, payment.providerSessionId || transactionId);
    return paid ? { ok: true as const } : { ok: false as const, message: "The sponsorship payment could not be confirmed." };
  }
  return { ok: true as const };
}

export async function failPaidService(payment: PlatformPayment, reason: string) {
  if (payment.service === "uk_cv_assistant") {
    await markCvPaymentFailed(await cvPaymentId(payment), reason, "webhook");
  }
}
