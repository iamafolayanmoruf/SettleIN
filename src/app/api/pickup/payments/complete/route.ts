import { loadPayable } from "@/lib/pickup/payments";
import { reconcileSession } from "@/lib/payments/engine";
import { findPayment } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { bookingId?: string; sessionId?: string } | null;
  if (!body?.bookingId) return Response.json({ message: "Missing booking." }, { status: 400 });
  const booking = await loadPayable(body.bookingId);
  if (!booking) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  if (booking.status !== "awaiting_payment") return Response.json({ booking });
  if (body.sessionId) await reconcileSession(body.sessionId, "reconciliation");
  const current = await loadPayable(body.bookingId);
  if (current && current.status !== "awaiting_payment") return Response.json({ booking: current });
  const payment = await findPayment({ requestId: body.bookingId, service: "airport_pickup" });
  return Response.json({ booking: current ?? booking, pending: true, paymentStatus: payment?.status ?? "payment_pending", message: "Payment is waiting for provider confirmation." }, { status: 402 });
}
