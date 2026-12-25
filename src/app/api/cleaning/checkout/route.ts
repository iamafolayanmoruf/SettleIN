import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { createCleaningCheckout } from "@/lib/cleaning/payments";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Sign in to pay for this booking." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const origin = new URL(request.url).origin;
  const checkout = await createCleaningCheckout(user, body?.id ?? "", origin);
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
