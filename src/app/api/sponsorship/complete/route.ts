import { reconcileSession } from "@/lib/payments/engine";
import { latestPaymentFor } from "@/lib/sponsorship/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user?.email) return Response.json({ message: "Sign in to confirm payment." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  const payment = await latestPaymentFor(user.id);
  if (!payment) return Response.json({ message: "No payment was found." }, { status: 404 });
  if (payment.status === "paid") return Response.json({ payment });
  if (body?.sessionId) await reconcileSession(body.sessionId, "reconciliation");
  const current = await latestPaymentFor(user.id);
  if (current?.status === "paid") return Response.json({ payment: current });
  return Response.json({ message: "Payment has not been confirmed yet.", payment: current }, { status: 402 });
}
