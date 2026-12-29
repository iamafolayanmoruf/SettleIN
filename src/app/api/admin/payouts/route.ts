import { requirePermission } from "@/lib/admin/permissions";
import { writeAudit, clientIp } from "@/lib/admin/audit";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function payoutClient() {
  return createServiceClient() ?? (await createSupabaseServer());
}

export async function GET() {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await payoutClient();
  if (!supabase) return Response.json({ message: "The support session has expired." }, { status: 401 });
  const listed = await supabase.rpc("admin_list_partner_payouts");
  if (listed.error) return Response.json({ message: listed.error.message === "permission denied for function admin_list_partner_payouts" ? "Sign in with the admin email to load payouts." : listed.error.message }, { status: 400 });
  const payouts = typeof listed.data === "string" ? JSON.parse(listed.data) : listed.data;
  const paid = await supabase.from("driver_earnings").select("partner_id, booking_id, amount_pence, paid_at").eq("status", "paid").order("paid_at", { ascending: false }).limit(20);
  return Response.json({
    payouts: Array.isArray(payouts) ? payouts : [],
    paid: (paid.data ?? []).map((item) => ({
      partnerId: String(item.partner_id),
      bookingId: String(item.booking_id),
      amountPence: Number(item.amount_pence) || 0,
      paidAt: item.paid_at ? String(item.paid_at) : "",
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requirePermission(["payments.payouts", "payments"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await payoutClient();
  if (!supabase) return Response.json({ message: "The support session has expired." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { partnerId?: string } | null;
  const partnerId = body?.partnerId?.trim() ?? "";
  if (!partnerId) return Response.json({ message: "Choose a partner to pay." }, { status: 400 });
  const paid = await supabase.rpc("admin_pay_partner", { partner: partnerId });
  if (paid.error) {
    await writeAudit({ admin: gate.access.email || "admin", action: "pay-partner", target: partnerId, ip: clientIp(request), status: "blocked" });
    const message = paid.error.message.includes("permission denied") || paid.error.message.includes("Sign in on the Support Team desk")
      ? "Sign in with the admin email to pay a partner."
      : paid.error.message;
    return Response.json({ message }, { status: 400 });
  }
  const result = (typeof paid.data === "string" ? JSON.parse(paid.data) : paid.data) as { email?: string; name?: string; amountPence?: number } | null;
  const amount = ((result?.amountPence ?? 0) / 100).toFixed(2);
  if (result?.email) {
    await sendPartnerMail(
      result.email,
      "You have been paid",
      `Hello ${result.name || "there"}, SettlingIN has paid £${amount}. The payment is marked paid on your payouts page.`,
    );
  }
  await writeAudit({ admin: gate.access.email || "admin", action: "pay-partner", target: partnerId, ip: clientIp(request), status: "ok" });
  return Response.json({ ok: true, message: `Paid £${amount}. The partner can see this payment on their dashboard.` });
}
