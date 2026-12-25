import { signedInCvUser } from "@/lib/cv/auth";
import { createCvCheckout } from "@/lib/cv/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { requestId?: string; agreed?: boolean } | null;
  if (!body?.agreed) return Response.json({ message: "Agree to the UK CV Assistant Refund Policy before paying." }, { status: 400 });
  const requestId = body.requestId?.trim() ?? "";
  if (!requestId) return Response.json({ message: "Choose a request." }, { status: 400 });
  const checkout = await createCvCheckout(user, requestId, new URL(request.url).origin);
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
