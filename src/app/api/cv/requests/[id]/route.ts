import { signedInCvUser } from "@/lib/cv/auth";
import { reconcileCvSession } from "@/lib/cv/payments";
import { cancelCvRequest, loadCvRequest, requestCvRefund } from "@/lib/cv/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see this request." }, { status: 401 });
  const { id } = await context.params;
  const cv = await loadCvRequest(id);
  if (!cv || cv.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  const pending = cv.payments.find((item) => item.stripeSessionId && item.status !== "paid");
  if (pending?.stripeSessionId) await reconcileCvSession(pending.stripeSessionId, "system");
  return Response.json({ request: await loadCvRequest(id) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to update this request." }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: string; reason?: string; comments?: string; sessionId?: string } | null;
  if (body?.action === "cancel") {
    const cancelled = await cancelCvRequest(user.id, id);
    if (!cancelled.ok) return Response.json({ message: cancelled.message }, { status: 400 });
    return Response.json({ ok: true });
  }
  if (body?.action === "refund") {
    const reason = body.reason?.trim() ?? "";
    if (reason.length < 4) return Response.json({ message: "Enter the reason for the refund." }, { status: 400 });
    const saved = await requestCvRefund(user.id, id, reason.slice(0, 500), (body.comments ?? "").trim().slice(0, 1500));
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "We've received your refund request and our team is reviewing it." });
  }
  if (body?.action === "reconcile" && body.sessionId) {
    const result = await reconcileCvSession(body.sessionId, "system");
    return Response.json(result, { status: result.ok ? 200 : 402 });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
