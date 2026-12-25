import { signedInCvUser } from "@/lib/cv/auth";
import { reconcileSession } from "@/lib/payments/engine";
import { confirmItSupportComplete, loadItSupportRequest, rateItSupport, replyToItSupport } from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see this request." }, { status: 401 });
  const { id } = await context.params;
  const request = await loadItSupportRequest(id);
  if (!request || request.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  return Response.json({ request });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to update this request." }, { status: 401 });
  const { id } = await context.params;
  const current = await loadItSupportRequest(id);
  if (!current || current.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string; action?: string; message?: string; rating?: number; comment?: string } | null;
  if (body?.sessionId) {
    const result = await reconcileSession(body.sessionId, "reconciliation");
    return Response.json({ ...result, request: await loadItSupportRequest(id) }, { status: result.ok ? 200 : 402 });
  }
  if (body?.action === "message") {
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
    if (!message) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const sent = await replyToItSupport(id, "member", user.name, message);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, request: await loadItSupportRequest(id) });
  }
  if (body?.action === "confirm") {
    const confirmed = await confirmItSupportComplete(id, user.id);
    if (!confirmed.ok) return Response.json({ message: confirmed.message }, { status: 400 });
    return Response.json({ ok: true, request: await loadItSupportRequest(id) });
  }
  if (body?.action === "rate") {
    const rated = await rateItSupport(id, user.id, Number(body.rating ?? 0), typeof body.comment === "string" ? body.comment : "");
    if (!rated.ok) return Response.json({ message: rated.message }, { status: 400 });
    return Response.json({ ok: true, request: await loadItSupportRequest(id) });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
