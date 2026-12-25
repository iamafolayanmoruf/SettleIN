import { signedInCvUser } from "@/lib/cv/auth";
import { createDocumentUpload, loadDocumentRequest, recordDocumentFile } from "@/lib/documents/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to upload a document." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { action?: string; requestId?: string; fileName?: string; fileSize?: number; contentType?: string; path?: string } | null;
  const requestId = body?.requestId?.trim() ?? "";
  const current = await loadDocumentRequest(requestId);
  if (!current || current.userId !== user.id) return Response.json({ message: "That request could not be found." }, { status: 404 });
  if (body?.action === "record") {
    const saved = await recordDocumentFile({
      requestId,
      userId: user.id,
      kind: "source",
      path: body.path ?? "",
      fileName: body.fileName ?? "",
      fileSize: Number(body.fileSize ?? 0),
      uploadedBy: user.email,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true });
  }
  const started = await createDocumentUpload({
    requestId,
    userId: user.id,
    kind: "source",
    fileName: body?.fileName ?? "",
    fileSize: Number(body?.fileSize ?? 0),
    contentType: body?.contentType || "application/octet-stream",
  });
  if (!started.ok) return Response.json({ message: started.message }, { status: 400 });
  return Response.json(started);
}
