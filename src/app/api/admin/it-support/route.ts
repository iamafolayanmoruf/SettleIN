import { requirePermission } from "@/lib/admin/permissions";
import { itSupportStatuses, type ItSupportStatus } from "@/lib/it-support/catalog";
import {
  assignItTechnician,
  createItSupportUpload,
  listItTechnicians,
  listPaidItSupportRequests,
  loadItSupportRequest,
  quoteItSupportExtra,
  recordItSupportFile,
  replyToItSupport,
  saveItSupportWork,
  saveItTechnician,
  updateItSupportStatus,
} from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json({ requests: await listPaidItSupportRequests(), technicians: await listItTechnicians() });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const actor = gate.access.email || "SettlingIN";
  if (body?.action === "technician") {
    const saved = await saveItTechnician(typeof body.email === "string" ? body.email : "", typeof body.fullName === "string" ? body.fullName : "");
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Technician saved." });
  }
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  const current = await loadItSupportRequest(id, true);
  if (!current || current.paymentStatus !== "paid") return Response.json({ message: "That paid request could not be found." }, { status: 404 });
  if (body?.action === "upload-url") {
    const started = await createItSupportUpload({
      requestId: id,
      userId: current.userId,
      actorEmail: actor,
      kind: "guide",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      admin: true,
      technician: false,
    });
    if (!started.ok) return Response.json({ message: started.message }, { status: 400 });
    return Response.json(started);
  }
  if (body?.action === "record-file") {
    const saved = await recordItSupportFile({
      requestId: id,
      userId: current.userId,
      actorEmail: actor,
      kind: "guide",
      path: typeof body.path === "string" ? body.path : "",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      admin: true,
      technician: false,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "File uploaded." });
  }
  if (body?.action === "assign") {
    const assigned = await assignItTechnician(id, typeof body.email === "string" ? body.email : "", typeof body.name === "string" ? body.name : "", actor);
    if (!assigned.ok) return Response.json({ message: assigned.message }, { status: 400 });
    return Response.json({ ok: true, message: "Technician assigned. The member has been notified." });
  }
  if (body?.action === "status") {
    const status = itSupportStatuses.find((item) => item.value === body.status)?.value as ItSupportStatus | undefined;
    if (!status || status === "awaiting_payment") return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await updateItSupportStatus(id, status, actor, "admin");
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated. The member has been notified." });
  }
  if (body?.action === "save") {
    const saved = await saveItSupportWork(id, {
      appointmentAt: typeof body.appointmentAt === "string" ? body.appointmentAt : undefined,
      sessionLink: typeof body.sessionLink === "string" ? body.sessionLink : undefined,
      workNotes: typeof body.workNotes === "string" ? body.workNotes : undefined,
      actionsTaken: typeof body.actionsTaken === "string" ? body.actionsTaken : undefined,
      internalNotes: typeof body.internalNotes === "string" ? body.internalNotes : undefined,
    }, actor, "admin");
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request saved." });
  }
  if (body?.action === "reply") {
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 2000) : "";
    if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const sent = await replyToItSupport(id, "admin", actor, reply);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "Message sent." });
  }
  if (body?.action === "quote") {
    const quoted = await quoteItSupportExtra(
      typeof body.quoteId === "string" ? body.quoteId : "",
      typeof body.description === "string" ? body.description : "",
      Math.round(Number(body.amountPounds ?? 0) * 100),
      actor,
    );
    if (!quoted.ok) return Response.json({ message: quoted.message }, { status: 400 });
    return Response.json({ ok: true, message: "Quotation sent to the member." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
