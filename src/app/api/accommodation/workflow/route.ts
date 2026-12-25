import { loadOwnedStay, saveStay, tellSupport } from "@/lib/accommodation/workflow-store";
import { formatPounds, memberDecision, publishedOptions, saveReview, selectedOption, stageLabels, stageMessage, optionTotal, type StayOption } from "@/lib/accommodation/workflow";
import { reconcileSession } from "@/lib/payments/engine";
import { findPayment } from "@/lib/payments/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function member() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!user) return null;
  return user;
}

export async function GET(request: Request) {
  const user = await member();
  if (!user) return Response.json({ message: "Sign in to see this request." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const stay = await loadOwnedStay(user.id, id);
  if (!stay) return Response.json({ message: "That accommodation request could not be found." }, { status: 404 });
  const chosen = selectedOption(stay.workflow);
  return Response.json({
    stay: {
      id: stay.id,
      createdAt: stay.createdAt,
      city: stay.city,
      area: stay.area,
      postcodeDistrict: stay.postcodeDistrict,
      moveInDate: stay.moveInDate,
      checkoutDate: stay.workflow.checkoutDate,
      occupants: stay.occupants,
      budget: stay.budget,
      accommodationType: stay.accommodationType,
      notes: stay.notes,
      furnished: stay.furnished,
      stage: stay.workflow.stage,
      stageLabel: stageLabels[stay.workflow.stage],
      message: stay.workflow.requestDecision === "declined" ? `The support team declined this request. ${stay.workflow.supportDeclineReason}` : stageMessage(stay.workflow.stage, stay.workflow.payment.status === "paid"),
      requestDecision: stay.workflow.requestDecision,
      supportDeclineReason: stay.workflow.supportDeclineReason,
      events: stay.workflow.events,
      options: publishedOptions(stay.workflow).map(publicOption),
      selected: chosen ? publicOption(chosen) : null,
      declineReason: stay.workflow.declineReason,
      payment: stay.workflow.payment,
      confirmationNumber: stay.workflow.confirmationNumber,
      propertyContact: stay.workflow.propertyContact,
      emergency: stay.workflow.emergency,
      review: stay.workflow.review,
      documents: stay.workflow.documents,
      totalLabel: chosen ? formatPounds(optionTotal(chosen)) : "",
    },
  });
}

export async function POST(request: Request) {
  const user = await member();
  if (!user) return Response.json({ message: "Sign in to update this request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string; optionId?: string; agreed?: boolean; reason?: string; review?: string; sessionId?: string; last4?: string } | null;
  const stay = body?.id ? await loadOwnedStay(user.id, body.id) : null;
  if (!stay || !body?.action) return Response.json({ message: "That accommodation request could not be found." }, { status: 404 });
  const name = stay.fullName || "You";
  if (body.action === "accept" || body.action === "decline") {
    const result = memberDecision(stay.workflow, { action: body.action, optionId: body.optionId, agreed: body.agreed, reason: body.reason, name });
    if ("error" in result && result.error) return Response.json({ message: result.error }, { status: 400 });
    const workflow = result.workflow!;
    const subject = body.action === "accept" ? "Selection received" : "New accommodation options coming";
    const note = body.action === "accept" ? "The accommodation team is reviewing the property you selected." : "The accommodation team will look again using your feedback.";
    await saveStay(stay, workflow, { subject, body: note });
    await tellSupport(body.action === "accept" ? "User selected accommodation" : "User declined accommodation options", `${stay.fullName} · ${stay.city}`, stay.id);
    return Response.json({ ok: true });
  }
  if (body.action === "review") {
    const result = saveReview(stay.workflow, body.review ?? "");
    if ("error" in result && result.error) return Response.json({ message: result.error }, { status: 400 });
    await saveStay(stay, result.workflow!);
    return Response.json({ ok: true });
  }
  if (body.action === "demo_pay") {
    return Response.json({ message: "Pay through the secure payment page. The request stays Payment Pending until the payment is verified." }, { status: 400 });
  }
  if (body.action === "confirm_payment") {
    if (body.sessionId) await reconcileSession(body.sessionId, "reconciliation");
    const payment = await findPayment({ requestId: stay.id, service: "accommodation" });
    const refreshed = await loadOwnedStay(user.id, stay.id);
    if (refreshed?.workflow.payment.status === "paid") return Response.json({ ok: true });
    return Response.json({ ok: true, pending: true, paymentStatus: payment?.status ?? "payment_pending", message: "Payment is waiting for provider confirmation." });
  }
  return Response.json({ message: "That update is not available." }, { status: 400 });
}

function publicOption(option: StayOption) {
  const { staffNotes: _private, ...rest } = option;
  return { ...rest, totalPence: optionTotal(option) };
}
