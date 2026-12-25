import { requirePermission } from "@/lib/admin/permissions";
import { cleaningStatuses, type CleaningStatus } from "@/lib/cleaning/catalog";
import { assignCleaner, listAdminCleaningBookings, listAssignableCleaners, saveCleaningAdmin } from "@/lib/cleaning/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json({ bookings: await listAdminCleaningBookings(), cleaners: await listAssignableCleaners() });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action === "assign") {
    const assigned = await assignCleaner(id, {
      cleanerId: typeof body.cleanerId === "string" ? body.cleanerId : "",
      cleanerName: typeof body.cleanerName === "string" ? body.cleanerName.trim().slice(0, 120) : "",
      companyName: typeof body.companyName === "string" ? body.companyName.trim().slice(0, 120) : "",
      amountPence: Math.round(Number(body.amountPounds) * 100),
      durationHours: Number(body.durationHours) || 1,
      date: typeof body.date === "string" ? body.date : "",
      time: typeof body.time === "string" ? body.time : "",
      note: typeof body.note === "string" ? body.note.trim().slice(0, 1000) : "",
      arrivalTime: typeof body.arrivalTime === "string" ? body.arrivalTime.trim().slice(0, 40) : "",
    });
    if (!assigned.ok) return Response.json({ message: assigned.message }, { status: 400 });
    return Response.json({ ok: true, message: "Quotation sent. The member can pay to confirm the booking." });
  }
  if (body?.action === "save") {
    const status = cleaningStatuses.find((item) => item.value === body.status)?.value as CleaningStatus | undefined;
    const saved = await saveCleaningAdmin(id, {
      internalNotes: typeof body.internalNotes === "string" ? body.internalNotes.slice(0, 4000) : undefined,
      status,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request updated." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
