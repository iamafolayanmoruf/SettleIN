import { requirePermission } from "@/lib/admin/permissions";
import { listAdminAssistantBookings, listAssignableAssistants, quoteAssistantBooking } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json({ bookings: await listAdminAssistantBookings(), assistants: await listAssignableAssistants() });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action !== "quote") return Response.json({ message: "Choose what to do." }, { status: 400 });
  const quoted = await quoteAssistantBooking(id, {
    assistantId: typeof body.assistantId === "string" ? body.assistantId : "",
    amountPence: Math.round(Number(body.amountPounds) * 100),
    date: typeof body.date === "string" ? body.date : "",
    time: typeof body.time === "string" ? body.time.trim().slice(0, 40) : "",
    note: typeof body.note === "string" ? body.note : "",
    internalNotes: typeof body.internalNotes === "string" ? body.internalNotes : "",
  });
  if (!quoted.ok) return Response.json({ message: quoted.message }, { status: 400 });
  return Response.json({ ok: true, message: "Quotation sent. The member can pay to confirm the booking." });
}
