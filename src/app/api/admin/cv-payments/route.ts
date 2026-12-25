import { requirePermission } from "@/lib/admin/permissions";
import { cvRefundStatuses, type CvRefundStatus } from "@/lib/cv/catalog";
import { linkUnmatchedPayment, processCvRefund, reconcileOpenCvPayments, updateCvChargeback } from "@/lib/cv/payments";
import { decideCvRefund, listAdminCvPayments } from "@/lib/cv/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission(["payments", "bookings"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  await reconcileOpenCvPayments();
  return Response.json(await listAdminCvPayments());
}

export async function POST(request: Request) {
  const gate = await requirePermission(["payments", "bookings"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { action?: string; id?: string; status?: string; note?: string; requestId?: string } | null;
  if (body?.action === "reconcile") return Response.json(await reconcileOpenCvPayments());
  if (body?.action === "refund") {
    const status = cvRefundStatuses.find((item) => item.value === body.status)?.value as CvRefundStatus | undefined;
    if (!body.id || !status) return Response.json({ message: "Choose a refund decision." }, { status: 400 });
    const decided = await decideCvRefund(body.id, status, (body.note ?? "").slice(0, 1500), gate.access.email || "SettlingIN");
    if (!decided.ok) return Response.json({ message: decided.message }, { status: 400 });
    if (status === "refund_approved" || status === "refund_processed") {
      if (decided.paymentId) await processCvRefund(decided.paymentId);
    }
    return Response.json({ ok: true, message: "Refund updated. The member has been notified." });
  }
  if (body?.action === "link") {
    if (!body.id || !body.requestId) return Response.json({ message: "Choose a payment and a request." }, { status: 400 });
    const linked = await linkUnmatchedPayment(body.id, body.requestId);
    if (!linked.ok) return Response.json({ message: linked.message }, { status: 400 });
    return Response.json({ ok: true, message: "Payment linked." });
  }
  if (body?.action === "duplicate-refund") {
    if (!body.id) return Response.json({ message: "Choose a duplicate payment." }, { status: 400 });
    const refunded = await processCvRefund(body.id);
    if (!refunded.ok) return Response.json({ message: refunded.message }, { status: 400 });
    return Response.json({ ok: true, message: "Duplicate payment refund started." });
  }
  if (body?.action === "chargeback") {
    if (!body.id || (body.status !== "chargeback_won" && body.status !== "chargeback_lost")) {
      return Response.json({ message: "Choose the chargeback outcome." }, { status: 400 });
    }
    const updated = await updateCvChargeback(body.id, body.status);
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Chargeback outcome saved." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
