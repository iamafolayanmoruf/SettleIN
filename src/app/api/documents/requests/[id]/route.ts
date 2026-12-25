import { signedInCvUser } from "@/lib/cv/auth";
import { reconcileSession } from "@/lib/payments/engine";
import { loadDocumentRequest } from "@/lib/documents/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see this request." }, { status: 401 });
  const { id } = await context.params;
  const request = await loadDocumentRequest(id);
  if (!request || request.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  return Response.json({ request });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to check this payment." }, { status: 401 });
  const { id } = await context.params;
  const current = await loadDocumentRequest(id);
  if (!current || current.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { sessionId?: string } | null;
  if (!body?.sessionId) return Response.json({ message: "Missing payment session." }, { status: 400 });
  const result = await reconcileSession(body.sessionId, "reconciliation");
  return Response.json({ ...result, request: await loadDocumentRequest(id) }, { status: result.ok ? 200 : 402 });
}
