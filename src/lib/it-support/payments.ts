import { startPlatformCheckout } from "@/lib/payments/engine";
import { itSupportPricePence, itSupportServiceName } from "./catalog";
import { loadItSupportQuote, loadItSupportRequest } from "./store";

export async function createItSupportCheckout(user: { id: string; email: string; name: string }, requestId: string, origin: string) {
  const request = await loadItSupportRequest(requestId, true);
  if (!request || request.userId !== user.id) return { ok: false as const, message: "That request could not be found." };
  if (request.paymentStatus === "paid") return { ok: false as const, message: "This request is already paid." };
  if (!request.scopeAcknowledged) return { ok: false as const, message: "Confirm the £20 service scope before paying." };
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "remote_it_support",
    requestId,
    amountPence: itSupportPricePence,
    productName: itSupportServiceName,
    successUrl: `${origin}/remote-it-support/pay/${requestId}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/remote-it-support/pay/${requestId}?cancelled=1`,
  });
  if (!checkout.ok) return { ok: true as const, mode: "unavailable" as const, message: checkout.message };
  return { ok: true as const, mode: "checkout" as const, url: checkout.url };
}

export async function createItSupportQuoteCheckout(user: { id: string; email: string; name: string }, quoteId: string, origin: string) {
  const quote = await loadItSupportQuote(quoteId);
  if (!quote) return { ok: false as const, message: "That quotation could not be found." };
  const request = await loadItSupportRequest(quote.requestId, true);
  if (!request || request.userId !== user.id) return { ok: false as const, message: "That quotation could not be found." };
  if (quote.status === "paid") return { ok: false as const, message: "This quotation is already paid." };
  if (quote.status !== "accepted") return { ok: false as const, message: "Accept the quotation before paying." };
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "remote_it_support",
    requestId: `quote_${quoteId}`,
    amountPence: quote.amountPence,
    productName: `${itSupportServiceName} additional work`,
    successUrl: `${origin}/remote-it-support/requests/${request.id}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/remote-it-support/requests/${request.id}?cancelled=1`,
  });
  if (!checkout.ok) return { ok: true as const, mode: "unavailable" as const, message: checkout.message };
  return { ok: true as const, mode: "checkout" as const, url: checkout.url };
}
