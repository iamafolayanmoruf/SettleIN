import { startPlatformCheckout } from "@/lib/payments/engine";
import { loadAssistantBooking } from "./store";

export async function createAssistantCheckout(user: { id: string; email: string; name: string }, bookingId: string, origin: string) {
  const booking = await loadAssistantBooking(bookingId, "admin");
  if (!booking || booking.userId !== user.id) return { ok: false as const, message: "That booking could not be found." };
  if (booking.paymentStatus === "paid") return { ok: false as const, message: "This booking is already paid." };
  if (booking.amountPence < 100) return { ok: false as const, message: "The quotation is not ready yet." };
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "personal_assistant",
    requestId: bookingId,
    amountPence: booking.amountPence,
    productName: `Personal Assistant ${booking.reference}`,
    successUrl: `${origin}/assistance/pay/${bookingId}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/assistance/pay/${bookingId}?cancelled=1`,
  });
  if (!checkout.ok) return { ok: true as const, mode: "unavailable" as const, message: checkout.message };
  return { ok: true as const, mode: "checkout" as const, url: checkout.url };
}
