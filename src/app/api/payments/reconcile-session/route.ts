import { signedInCvUser } from "@/lib/cv/auth";
import { reconcileSession } from "@/lib/payments/engine";
import { findPayment } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to check this payment." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  if (!body?.sessionId) return Response.json({ message: "Missing payment session." }, { status: 400 });
  const payment = (await findPayment({ sessionId: body.sessionId })) ?? (await findPayment({ reference: body.sessionId }));
  if (!payment || payment.userId !== user.id) return Response.json({ message: "That payment could not be found." }, { status: 404 });
  const result = await reconcileSession(body.sessionId, "reconciliation");
  return Response.json(result, { status: result.ok ? 200 : 402 });
}
