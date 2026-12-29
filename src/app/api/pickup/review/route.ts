import { signedInCvUser } from "@/lib/cv/auth";
import { startPlatformCheckout } from "@/lib/payments/engine";
import { getBooking } from "@/lib/pickup/store";
import { loadTripReview, loadTripReviewSkip, saveTripReview, skipTripReview } from "@/lib/pickup/tracking";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see this review." }, { status: 401 });
  const bookingId = new URL(request.url).searchParams.get("bookingId")?.trim() ?? "";
  const booking = await getBooking(bookingId);
  if (!booking || booking.passenger.email.toLowerCase() !== user.email.toLowerCase()) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json({ review: await loadTripReview(bookingId, user.id), skipped: await loadTripReviewSkip(bookingId, user.id), completed: booking.status === "completed" });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to review this trip." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { bookingId?: string; rating?: number; comment?: string; tipPence?: number; skip?: boolean } | null;
  const bookingId = body?.bookingId?.trim() ?? "";
  const booking = await getBooking(bookingId);
  if (!booking || booking.passenger.email.toLowerCase() !== user.email.toLowerCase()) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  if (body?.skip) {
    const skipped = await skipTripReview(bookingId, user.id);
    if (!skipped.ok) return Response.json({ message: skipped.message }, { status: 400 });
    return Response.json({ ok: true, skipped: true });
  }
  const rating = Math.round(Number(body?.rating));
  if (rating < 1 || rating > 5) return Response.json({ message: "Choose a rating from 1 to 5." }, { status: 400 });
  const tipPence = Math.max(0, Math.round(Number(body?.tipPence) || 0));
  const saved = await saveTripReview({ bookingId, userId: user.id, rating, comment: typeof body?.comment === "string" ? body.comment.trim() : "", tipPence });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  if (tipPence < 100) return Response.json({ ok: true, paid: tipPence === 0 });
  const origin = new URL(request.url).origin;
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "airport_pickup_tip",
    requestId: `${bookingId}:tip`,
    amountPence: tipPence,
    productName: `Driver tip ${booking.reference}`,
    successUrl: `${origin}/airport-pickup/confirmation/${bookingId}?tip_session={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/airport-pickup/confirmation/${bookingId}?tip_cancelled=1`,
  });
  if (!checkout.ok) return Response.json({ ok: true, paid: false, message: checkout.message });
  return Response.json({ ok: true, paid: false, url: checkout.url });
}
