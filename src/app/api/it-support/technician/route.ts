import { signedInCvUser } from "@/lib/cv/auth";
import { itSupportStatuses, type ItSupportStatus } from "@/lib/it-support/catalog";
import {
  createItSupportUpload,
  findItTechnician,
  listTechnicianJobs,
  loadItSupportRequest,
  recommendItSupportExtra,
  recordItSupportFile,
  replyToItSupport,
  saveItSupportWork,
  updateItSupportStatus,
} from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

async function technicianUser() {
  const user = await signedInCvUser();
  if (!user) return null;
  const technician = await findItTechnician(user.email);
  if (!technician) return null;
  return { ...user, technicianName: technician.fullName || user.name };
}

export async function GET() {
  const user = await technicianUser();
  if (!user) return Response.json({ message: "Sign in with a technician account to see assigned jobs." }, { status: 401 });
  return Response.json({ jobs: await listTechnicianJobs(user.email), name: user.technicianName });
}

export async function POST(request: Request) {
  const user = await technicianUser();
  if (!user) return Response.json({ message: "Sign in with a technician account to update a job." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const current = await loadItSupportRequest(id, true);
  if (!current || current.paymentStatus !== "paid" || current.technicianEmail.toLowerCase() !== user.email.toLowerCase()) {
    return Response.json({ message: "That job is not assigned to you." }, { status: 404 });
  }
  if (body?.action === "upload-url") {
    const started = await createItSupportUpload({
      requestId: id,
      userId: current.userId,
      actorEmail: user.email,
      kind: "guide",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      admin: false,
      technician: true,
    });
    if (!started.ok) return Response.json({ message: started.message }, { status: 400 });
    return Response.json(started);
  }
  if (body?.action === "record-file") {
    const saved = await recordItSupportFile({
      requestId: id,
      userId: current.userId,
      actorEmail: user.email,
      kind: "guide",
      path: typeof body.path === "string" ? body.path : "",
      fileName: typeof body.fileName === "string" ? body.fileName : "",
      fileSize: Number(body.fileSize ?? 0),
      admin: false,
      technician: true,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Guide uploaded." });
  }
  if (body?.action === "save") {
    const saved = await saveItSupportWork(id, {
      appointmentAt: typeof body.appointmentAt === "string" ? body.appointmentAt : undefined,
      sessionLink: typeof body.sessionLink === "string" ? body.sessionLink : undefined,
      workNotes: typeof body.workNotes === "string" ? body.workNotes : undefined,
      actionsTaken: typeof body.actionsTaken === "string" ? body.actionsTaken : undefined,
    }, user.email, "technician");
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Job updated." });
  }
  if (body?.action === "reply") {
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 2000) : "";
    if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const sent = await replyToItSupport(id, "technician", user.technicianName, reply);
    if (!sent.ok) return Response.json({ message: sent.message }, { status: 400 });
    return Response.json({ ok: true, message: "Message sent." });
  }
  if (body?.action === "status") {
    const status = itSupportStatuses.find((item) => item.value === body.status)?.value as ItSupportStatus | undefined;
    const allowed = new Set(["support_in_progress", "awaiting_confirmation", "completed"]);
    if (!status || !allowed.has(status)) return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await updateItSupportStatus(id, status, user.email, "technician");
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated. The member has been notified." });
  }
  if (body?.action === "recommend") {
    const saved = await recommendItSupportExtra(id, typeof body.recommendation === "string" ? body.recommendation : "", user.email);
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Recommendation sent to the admin team. Do not start extra work until it is quoted and paid." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
