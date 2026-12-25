import { signedInCvUser } from "@/lib/cv/auth";
import { createItSupportCheckout, createItSupportQuoteCheckout } from "@/lib/it-support/payments";
import { acceptItSupportQuote, acknowledgeItSupportScope } from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay for this support request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { requestId?: string; quoteId?: string; acknowledged?: boolean } | null;
  const origin = new URL(request.url).origin;
  if (body?.quoteId) {
    const accepted = await acceptItSupportQuote(body.quoteId, user.id);
    if (!accepted.ok) return Response.json({ message: accepted.message }, { status: 400 });
    const checkout = await createItSupportQuoteCheckout(user, body.quoteId, origin);
    if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
    return Response.json(checkout);
  }
  const requestId = body?.requestId?.trim() ?? "";
  if (!requestId) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.acknowledged) {
    const saved = await acknowledgeItSupportScope(requestId, user.id);
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  }
  const checkout = await createItSupportCheckout(user, requestId, origin);
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
