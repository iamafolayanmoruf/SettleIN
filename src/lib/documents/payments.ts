import { startPlatformCheckout } from "@/lib/payments/engine";
import { documentPricePence } from "./catalog";
import { loadDocumentRequest } from "./store";

export async function createDocumentCheckout(user: { id: string; email: string; name: string }, requestId: string, origin: string) {
  const request = await loadDocumentRequest(requestId, true);
  if (!request || request.userId !== user.id) return { ok: false as const, message: "That request could not be found." };
  if (request.paymentStatus === "paid") return { ok: false as const, message: "This request is already paid." };
  if (!request.files.some((file) => file.kind === "source")) return { ok: false as const, message: "Upload at least one document before paying." };
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "document_translation",
    requestId,
    amountPence: documentPricePence,
    productName: "Document Translation & Document Explanation",
    successUrl: `${origin}/document-translation/pay/${requestId}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/document-translation/pay/${requestId}?cancelled=1`,
  });
  if (!checkout.ok) return { ok: true as const, mode: "unavailable" as const, message: checkout.message };
  return { ok: true as const, mode: "checkout" as const, url: checkout.url };
}
