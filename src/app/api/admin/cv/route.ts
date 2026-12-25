import { requirePermission } from "@/lib/admin/permissions";
import { cvRequestStatuses, type CvRequestStatus } from "@/lib/cv/catalog";
import { reconcileOpenCvPayments } from "@/lib/cv/payments";
import { listAdminCvRequests, loadCvRequest, replyToCvRequest, saveCvAdminFields, saveCvFile, sendCvToUser, updateCvStatus } from "@/lib/cv/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  await reconcileOpenCvPayments();
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  const staff = supabase ? await supabase.from("admin_staff").select("email, full_name, status").eq("status", "active") : { data: [] };
  return Response.json({ requests: await listAdminCvRequests(), staff: staff.data ?? [] });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const id = String(form.get("id") ?? "");
    const current = await loadCvRequest(id, true);
    if (!current) return Response.json({ message: "That request could not be found." }, { status: 404 });
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ message: "Choose a finished CV file." }, { status: 400 });
    const saved = await saveCvFile({ requestId: id, userId: current.userId, kind: "delivered", file, uploadedBy: gate.access.email || "SettlingIN" });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Finished CV uploaded." });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action === "status") {
    const status = cvRequestStatuses.find((item) => item.value === body.status)?.value as CvRequestStatus | undefined;
    if (!status) return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await updateCvStatus(id, status, gate.access.email || "SettlingIN");
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated. The member has been notified." });
  }
  if (body?.action === "save") {
    const saved = await saveCvAdminFields(id, {
      assignedTo: typeof body.assignedTo === "string" ? body.assignedTo : undefined,
      assignedName: typeof body.assignedName === "string" ? body.assignedName : undefined,
      review: typeof body.review === "string" ? body.review.slice(0, 4000) : undefined,
      interviewSuggestions: typeof body.interviewSuggestions === "string" ? body.interviewSuggestions.slice(0, 4000) : undefined,
      recommendations: typeof body.recommendations === "string" ? body.recommendations.slice(0, 4000) : undefined,
      internalNotes: typeof body.internalNotes === "string" ? body.internalNotes.slice(0, 4000) : undefined,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request saved." });
  }
  if (body?.action === "reply") {
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 2000) : "";
    if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const sent = await replyToCvRequest(id, gate.access.email || "SettlingIN", reply);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "Reply sent." });
  }
  if (body?.action === "send") {
    const sent = await sendCvToUser(id, gate.access.email || "SettlingIN");
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "The finished CV has been sent to the member." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
