import { requirePermission } from "@/lib/admin/permissions";
import { addSponsorshipUpdate, issueSponsorshipCode, listSponsorshipCodes, listSponsorshipPayments, listSponsorshipUpdates, markSponsorshipPaid, readSponsorshipPrice, writeSponsorshipPrice } from "@/lib/sponsorship/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const [pricePence, payments, codes, updates] = await Promise.all([
    readSponsorshipPrice(),
    listSponsorshipPayments(),
    listSponsorshipCodes(),
    listSponsorshipUpdates(),
  ]);
  return Response.json({ pricePence, payments, codes, updates });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { action?: string; price?: string; paymentId?: string; title?: string; body?: string } | null;
  if (body?.action === "price") {
    const pounds = Number(String(body.price ?? "").replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(pounds) || pounds <= 0 || pounds > 10000) return Response.json({ message: "Enter a price in pounds." }, { status: 400 });
    const saved = await writeSponsorshipPrice(Math.round(pounds * 100));
    if (!saved) return Response.json({ message: "The price could not be saved." }, { status: 500 });
    return Response.json({ ok: true });
  }
  if (body?.action === "paid") {
    const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
    const paid = paymentId ? await markSponsorshipPaid(paymentId, null) : null;
    if (!paid) return Response.json({ message: "That payment could not be marked as paid." }, { status: 400 });
    return Response.json({ payment: paid });
  }
  if (body?.action === "code") {
    const paymentId = typeof body.paymentId === "string" ? body.paymentId : "";
    const issued = await issueSponsorshipCode(paymentId);
    if (!issued.ok) return Response.json({ message: issued.message }, { status: 400 });
    return Response.json({ code: issued.code });
  }
  if (body?.action === "update") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const text = typeof body.body === "string" ? body.body.trim() : "";
    if (title.length < 2 || text.length < 2) return Response.json({ message: "Write a title and the sponsorship update." }, { status: 400 });
    const saved = await addSponsorshipUpdate(title, text);
    if (!saved) return Response.json({ message: "The update could not be saved." }, { status: 500 });
    return Response.json({ ok: true });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
