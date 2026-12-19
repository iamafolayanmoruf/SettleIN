import { requirePermission } from "@/lib/admin/permissions";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The support session has expired." }, { status: 401 });
  const listed = await supabase.rpc("admin_list_partner_payouts");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const payouts = typeof listed.data === "string" ? JSON.parse(listed.data) : listed.data;
  return Response.json({ payouts: Array.isArray(payouts) ? payouts : [] });
}

export async function POST(request: Request) {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The support session has expired." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { partnerId?: string } | null;
  const partnerId = body?.partnerId?.trim() ?? "";
  if (!partnerId) return Response.json({ message: "Choose a partner to pay." }, { status: 400 });
  const paid = await supabase.rpc("admin_pay_partner", { partner: partnerId });
  if (paid.error) return Response.json({ message: paid.error.message }, { status: 400 });
  const result = (typeof paid.data === "string" ? JSON.parse(paid.data) : paid.data) as { email?: string; name?: string; amountPence?: number } | null;
  const amount = ((result?.amountPence ?? 0) / 100).toFixed(2);
  if (result?.email) {
    await sendPartnerMail(
      result.email,
      "You have been paid",
      `Hello ${result.name || "there"}, SettlingIN has paid £${amount} to your saved bank account. The payment is marked paid on your payouts page.`,
    );
  }
  return Response.json({ ok: true, message: `Paid £${amount}. The partner has been emailed.` });
}
