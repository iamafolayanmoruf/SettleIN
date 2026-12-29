import { randomUUID } from "node:crypto";
import { startPlatformCheckout } from "@/lib/payments/engine";
import { bookingInputSchema, bookingProblem, prepareBookingDraft } from "@/lib/pickup/schema";
import { buildBooking } from "@/lib/pickup/service";
import { getBooking, getHold, saveHold } from "@/lib/pickup/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServer();
    const user = supabase ? (await supabase.auth.getUser()).data.user : null;
    if (!user?.email) return Response.json({ message: "Sign in to pay." }, { status: 401 });
    const body = (await request.json().catch(() => null)) as { bookingId?: string; draft?: unknown } | null;
    let booking = body?.bookingId ? (await getBooking(body.bookingId)) ?? (await getHold(body.bookingId)) : null;
    if (!booking && body?.draft) {
      const parsed = bookingInputSchema.safeParse(prepareBookingDraft(body.draft));
      if (!parsed.success) return Response.json({ message: bookingProblem(parsed.error) }, { status: 400 });
      const built = await buildBooking(parsed.data, randomUUID());
      if (!built.ok) return Response.json({ message: built.message }, { status: 422 });
      booking = built.booking;
      await saveHold(booking);
    }
    if (!booking || booking.status !== "awaiting_payment") {
      return Response.json({ message: "This booking is not waiting for payment." }, { status: 404 });
    }
    const origin = requestOrigin(request);
    const mobile = request.headers.get("x-settlingin-client") === "mobile";
    const checkout = await startPlatformCheckout({
      userId: user.id,
      email: booking.passenger.email || user.email,
      fullName: `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim(),
      service: "airport_pickup",
      requestId: booking.id,
      amountPence: booking.totalPence,
      productName: "Airport Pickup",
      successUrl: mobile
        ? `${origin}/mobile/payment-return?booking=${encodeURIComponent(booking.id)}&session_id={CHECKOUT_SESSION_ID}`
        : `${origin}/airport-pickup/confirmation/${booking.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: mobile
        ? `${origin}/mobile/payment-return?booking=${encodeURIComponent(booking.id)}&cancelled=1`
        : `${origin}/airport-pickup/pay/${booking.id}?cancelled=1`,
    });
    if (!checkout.ok) return Response.json({ message: checkout.message, holdId: booking.id }, { status: 400 });
    return Response.json({ mode: "checkout" as const, url: checkout.url, holdId: booking.id, reference: checkout.reference });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "Try the payment again.";
    return Response.json({ message: `We could not start payment. ${detail}` }, { status: 500 });
  }
}

function requestOrigin(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
  if (host) return `${proto}://${host}`;
  return url.origin;
}
