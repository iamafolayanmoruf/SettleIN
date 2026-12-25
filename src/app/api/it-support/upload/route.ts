import { signedInCvUser } from "@/lib/cv/auth";
import { createItSupportUpload, loadItSupportRequest, recordItSupportFile } from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to upload a file." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { action?: string; requestId?: string; fileName?: string; fileSize?: number; path?: string } | null;
  const requestId = body?.requestId?.trim() ?? "";
  const current = await loadItSupportRequest(requestId);
  if (!current || current.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  if (body?.action === "record") {
    const saved = await recordItSupportFile({
      requestId,
      userId: user.id,
      actorEmail: user.email,
      kind: "source",
      path: body.path ?? "",
      fileName: body.fileName ?? "",
      fileSize: Number(body.fileSize ?? 0),
      admin: false,
      technician: false,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true });
  }
  const started = await createItSupportUpload({
    requestId,
    userId: user.id,
    actorEmail: user.email,
    kind: "source",
    fileName: body?.fileName ?? "",
    fileSize: Number(body?.fileSize ?? 0),
    admin: false,
    technician: false,
  });
  if (!started.ok) return Response.json({ message: started.message }, { status: 400 });
  return Response.json(started);
}
