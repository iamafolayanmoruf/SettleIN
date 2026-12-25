import { signedInCvUser } from "@/lib/cv/auth";
import { startPlatformCheckout } from "@/lib/payments/engine";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to pay for this removals request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const id = body?.id?.trim() ?? "";
  if (!id) return Response.json({ message: "Choose a removals request." }, { status: 400 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The request could not be loaded." }, { status: 500 });
  const current = await supabase.from("service_requests").select("id, kind, user_id, status, details").eq("id", id).maybeSingle();
  if (current.error || !current.data || current.data.kind !== "removals" || current.data.user_id !== user.id) {
    return Response.json({ message: "That removals request could not be found." }, { status: 404 });
  }
  if (current.data.status !== "awaiting_payment") return Response.json({ message: "This request is not ready for payment." }, { status: 400 });
  const details = current.data.details && typeof current.data.details === "object" && !Array.isArray(current.data.details) ? current.data.details as Record<string, unknown> : {};
  const amountPence = Number(details.pricePence ?? 0);
  if (!Number.isInteger(amountPence) || amountPence < 100) return Response.json({ message: "SettlingIN has not set a price for this request yet." }, { status: 400 });
  const origin = new URL(request.url).origin;
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    service: "removals",
    requestId: id,
    amountPence,
    productName: "Removals and Relocation Van Services",
    successUrl: `${origin}/dashboard/requests/${id}?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/removals?cancelled=1`,
  });
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json(checkout);
}
