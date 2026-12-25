import { loadOwnedStay } from "@/lib/accommodation/workflow-store";
import { optionTotal, selectedOption } from "@/lib/accommodation/workflow";
import { startPlatformCheckout } from "@/lib/payments/engine";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) return Response.json({ message: "Sign in to pay." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string } | null;
  const stay = body?.id ? await loadOwnedStay(user.id, body.id) : null;
  const option = stay ? selectedOption(stay.workflow) : null;
  if (!stay || !option || stay.workflow.stage !== "payment_required") {
    return Response.json({ message: "This booking is not waiting for payment." }, { status: 404 });
  }
  const origin = new URL(request.url).origin;
  const checkout = await startPlatformCheckout({
    userId: user.id,
    email: stay.email || user.email || "",
    fullName: stay.fullName,
    service: "accommodation",
    requestId: stay.id,
    amountPence: optionTotal(option),
    productName: option.name,
    successUrl: `${origin}/dashboard/requests/${stay.id}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/dashboard/requests/${stay.id}?cancelled=1`,
  });
  if (!checkout.ok) return Response.json({ message: checkout.message }, { status: 400 });
  return Response.json({ mode: "checkout" as const, url: checkout.url });
}
