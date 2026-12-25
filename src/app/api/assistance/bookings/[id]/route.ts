import { signedInCvUser } from "@/lib/cv/auth";
import { reconcileSession } from "@/lib/payments/engine";
import { loadAssistantBooking } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see this booking." }, { status: 401 });
  const { id } = await context.params;
  const booking = await loadAssistantBooking(id, "member");
  if (!booking || booking.userId !== user.id) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json({ booking });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to check this payment." }, { status: 401 });
  const { id } = await context.params;
  const current = await loadAssistantBooking(id, "member");
  if (!current || current.userId !== user.id) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  if (!body?.sessionId) return Response.json({ message: "Missing payment session." }, { status: 400 });
  const result = await reconcileSession(body.sessionId, "reconciliation");
  return Response.json({ ...result, booking: await loadAssistantBooking(id, "member") }, { status: result.ok ? 200 : 402 });
}
