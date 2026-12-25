import { signedInCvUser } from "@/lib/cv/auth";
import { createDocumentCheckout } from "@/lib/documents/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay for this document request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { requestId?: string } | null;
  const requestId = body?.requestId?.trim() ?? "";
  if (!requestId) return Response.json({ message: "Choose a request." }, { status: 400 });
  const checkout = await createDocumentCheckout(user, requestId, new URL(request.url).origin);
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
