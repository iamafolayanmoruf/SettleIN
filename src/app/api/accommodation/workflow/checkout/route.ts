import { loadOwnedStay, saveStay, tellSupport } from "@/lib/accommodation/workflow-store";
import { formatPounds, markPaid, optionTotal, selectedOption } from "@/lib/accommodation/workflow";
import { paymentsReady, stripeClient } from "@/lib/pickup/payments";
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
  const total = optionTotal(option);
  if (!paymentsReady()) {
    const result = markPaid(stay.workflow, stay.fullName || "You", "preview", "Recorded without a card payment");
    if ("error" in result && result.error) return Response.json({ message: result.error }, { status: 400 });
    await saveStay(stay, result.workflow!, { subject: "Payment received", body: "The support team will confirm your payment. You will get a receipt by email once it is confirmed." });
    await tellSupport("Accommodation payment completed", `${stay.fullName} · ${option.name} · ${formatPounds(total)}`, stay.id);
    return Response.json({ mode: "preview" as const });
  }
  const stripe = stripeClient();
  if (!stripe) return Response.json({ message: "Payment is not available right now." }, { status: 500 });
  const origin = new URL(request.url).origin;
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: stay.email,
    client_reference_id: stay.id,
    metadata: { accommodationRequestId: stay.id },
    success_url: `${origin}/dashboard/requests/${stay.id}?paid=1`,
    cancel_url: `${origin}/dashboard/requests/${stay.id}`,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "gbp",
        unit_amount: total,
        product_data: { name: option.name, description: `${option.location || stay.city} · ${stay.moveInDate}` },
      },
    }],
  });
  if (!session.url) return Response.json({ message: "Payment could not start." }, { status: 502 });
  return Response.json({ mode: "stripe" as const, url: session.url });
}
