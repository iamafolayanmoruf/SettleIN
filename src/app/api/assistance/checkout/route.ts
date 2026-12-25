import { signedInCvUser } from "@/lib/cv/auth";
import { createAssistantCheckout } from "@/lib/assistance/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay for this booking." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { bookingId?: string } | null;
  const bookingId = body?.bookingId?.trim() ?? "";
  if (!bookingId) return Response.json({ message: "Choose a booking." }, { status: 400 });
  const checkout = await createAssistantCheckout(user, bookingId, new URL(request.url).origin);
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
