import { notifyAdmins } from "@/lib/admin/notify";
import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
import { createSponsorshipPayment, formatPrice, hasSponsorshipAccess, latestPaymentFor, listSponsorshipUpdates, readSponsorshipPrice, redeemSponsorshipCode } from "@/lib/sponsorship/store";
import { createSupabaseServer } from "@/lib/supabase/server";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

async function signedInUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  return user;
}

export async function GET() {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Sign in to open Remote Software Engineer." }, { status: 401 });
  const [pricePence, payment, unlocked] = await Promise.all([
    readSponsorshipPrice(),
    latestPaymentFor(user.id),
    hasSponsorshipAccess(user.id),
  ]);
  const updates = unlocked ? await listSponsorshipUpdates() : [];
  return Response.json({
    pricePence,
    priceLabel: pricePence > 0 ? formatPrice(pricePence) : "",
    payment,
    unlocked,
    updates,
  });
}

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Sign in to continue." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { action?: string; code?: string; city?: string; notes?: string } | null;
  if (body?.action === "pay") {
    if (await hasSponsorshipAccess(user.id)) return Response.json({ message: "This account already has access." }, { status: 400 });
    const pricePence = await readSponsorshipPrice();
    if (pricePence < 1) return Response.json({ message: "The price has not been set yet. Please check again later." }, { status: 400 });
    const existing = await latestPaymentFor(user.id);
    if (existing && existing.status === "awaiting_payment" && existing.amountPence === pricePence) {
      return Response.json({ payment: existing, priceLabel: formatPrice(pricePence) });
    }
    const payment = await createSponsorshipPayment({
      userId: user.id,
      email: user.email,
      fullName: String(user.user_metadata?.full_name ?? user.email),
      amountPence: pricePence,
    });
    if (!payment) return Response.json({ message: "The payment could not be started." }, { status: 500 });
    await notifyAdmins({ kind: "sponsorship", title: `Remote Software Engineer payment from ${user.email}`, body: formatPrice(pricePence), href: "/admin/remote-software", requestId: payment.id });
    return Response.json({ payment, priceLabel: formatPrice(pricePence) });
  }
  if (body?.action === "redeem") {
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (code.length < 4) return Response.json({ message: "Enter the code from SettlingIN." }, { status: 400 });
    const result = await redeemSponsorshipCode(code);
    if (result !== "ok") return Response.json({ message: result }, { status: 400 });
    return Response.json({ unlocked: true });
  }
  if (body?.action === "request") {
    if (!(await hasSponsorshipAccess(user.id))) return Response.json({ message: "Enter your code before sending this request." }, { status: 403 });
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    if (city.length < 2) return Response.json({ message: "Enter your city." }, { status: 400 });
    if (notes.length > 1000) return Response.json({ message: "Keep the note under 1,000 characters." }, { status: 400 });
    const saved = await recordServiceRequest({
      id: randomUUID(),
      userId: user.id,
      email: user.email,
      kind: "remote_software",
      title: "Remote Software Engineer",
      summary: [city, notes].filter(Boolean).join(" · "),
      details: detailRecord({ city, notes }),
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
    return Response.json({ ok: true });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
