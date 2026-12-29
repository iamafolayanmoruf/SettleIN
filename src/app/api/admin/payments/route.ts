import { hasPermission, requirePermission } from "@/lib/admin/permissions";
import { clientDevice, clientIp, writeAudit } from "@/lib/admin/audit";
import { linkUnmatchedPlatformPayment, reconcileOpenPayments, refundPlatformPayment, updatePlatformChargeback } from "@/lib/payments/engine";
import { listPaymentAudits, listPayments, listWebhookEvents } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  await reconcileOpenPayments();
  return Response.json({
    payments: await listPayments(),
    events: await listWebhookEvents(),
    audits: await listPaymentAudits(),
  });
}

export async function POST(request: Request) {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { action?: string; id?: string; requestId?: string; service?: string; status?: string } | null;
  if (body?.action === "reconcile") return Response.json(await reconcileOpenPayments());
  if (body?.action === "refund" && body.id) {
    if (!gate.access.super && !hasPermission(gate.access.permissions, "payments.refund")) return Response.json({ message: "Your role cannot do that." }, { status: 403 });
    const refunded = await refundPlatformPayment(body.id, gate.access.email || "SettlingIN");
    await writeAudit({ admin: gate.access.email || "admin", role: gate.access.roleLabel, action: "Refund Processed", target: body.id, ip: clientIp(request), device: clientDevice(request), status: refunded.ok ? "ok" : "blocked" });
    if (!refunded.ok) return Response.json({ message: refunded.message }, { status: 400 });
    return Response.json({ ok: true, message: "Refund started with the payment provider." });
  }
  if (body?.action === "chargeback" && body.id && (body.status === "chargeback_won" || body.status === "chargeback_lost")) {
    const updated = await updatePlatformChargeback(body.id, body.status, gate.access.email || "SettlingIN");
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Chargeback updated." });
  }
  if (body?.action === "link" && body.id && body.requestId && body.service) {
    const linked = await linkUnmatchedPlatformPayment(body.id, body.requestId, body.service);
    if (!linked.ok) return Response.json({ message: linked.message }, { status: 400 });
    return Response.json({ ok: true, message: "Payment linked." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
