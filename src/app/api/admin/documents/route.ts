import { requirePermission } from "@/lib/admin/permissions";
import { documentRequestStatuses, type DocumentRequestStatus } from "@/lib/documents/catalog";
import { createDocumentUpload, listAdminDocumentRequests, loadDocumentRequest, recordDocumentFile, replyToDocumentRequest, saveDocumentAdminFields, sendDocumentToUser, updateDocumentStatus } from "@/lib/documents/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  const staff = supabase ? await supabase.from("admin_staff").select("email, full_name, status").eq("status", "active") : { data: [] };
  return Response.json({ requests: await listAdminDocumentRequests(), staff: staff.data ?? [] });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  const current = await loadDocumentRequest(id, true);
  if (!current) return Response.json({ message: "That request could not be found." }, { status: 404 });
  const actor = gate.access.email || "SettlingIN";
  if (body?.action === "upload-url") {
    const started = await createDocumentUpload({
      requestId: id,
      userId: current.userId,
      kind: "delivered",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      contentType: typeof body.contentType === "string" ? body.contentType : "application/octet-stream",
    });
    if (!started.ok) return Response.json({ message: started.message }, { status: 400 });
    return Response.json(started);
  }
  if (body?.action === "record-file") {
    const saved = await recordDocumentFile({
      requestId: id,
      userId: current.userId,
      kind: "delivered",
      path: typeof body.path === "string" ? body.path : "",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      uploadedBy: actor,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Completed file uploaded." });
  }
  if (body?.action === "status") {
    const status = documentRequestStatuses.find((item) => item.value === body.status)?.value as DocumentRequestStatus | undefined;
    if (!status || status === "payment_pending") return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await updateDocumentStatus(id, status, actor);
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated. The member has been notified." });
  }
  if (body?.action === "save") {
    const saved = await saveDocumentAdminFields(id, {
      assignedTo: typeof body.assignedTo === "string" ? body.assignedTo : undefined,
      assignedName: typeof body.assignedName === "string" ? body.assignedName : undefined,
      response: typeof body.response === "string" ? body.response.slice(0, 8000) : undefined,
      internalNotes: typeof body.internalNotes === "string" ? body.internalNotes.slice(0, 4000) : undefined,
    }, actor);
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request saved." });
  }
  if (body?.action === "reply") {
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 2000) : "";
    if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const sent = await replyToDocumentRequest(id, actor, reply);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "Reply sent." });
  }
  if (body?.action === "send") {
    const sent = await sendDocumentToUser(id, actor);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "The completed work has been sent to the member." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
