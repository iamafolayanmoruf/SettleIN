import { documentLanguages, documentServiceTypes, documentTypes, needsLanguages, type DocumentServiceType } from "@/lib/documents/catalog";
import { signedInCvUser } from "@/lib/cv/auth";
import { createDocumentRequest, listOwnDocumentRequests } from "@/lib/documents/store";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your document requests." }, { status: 401 });
  return Response.json({ requests: await listOwnDocumentRequests(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before sending this request." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const serviceType = text(body?.serviceType, 40) as DocumentServiceType;
  if (!documentServiceTypes.some((item) => item.value === serviceType)) return Response.json({ message: "Choose what you would like us to do." }, { status: 400 });
  const serviceOther = text(body?.serviceOther, 200);
  if (serviceType === "other" && serviceOther.length < 2) return Response.json({ message: "Tell us what you need." }, { status: 400 });
  const documentType = text(body?.documentType, 80);
  if (!documentTypes.includes(documentType as (typeof documentTypes)[number])) return Response.json({ message: "Choose the document type." }, { status: 400 });
  const documentTitle = text(body?.documentTitle, 160);
  if (documentTitle.length < 2) return Response.json({ message: "Enter the document title." }, { status: 400 });
  const originalLanguage = text(body?.originalLanguage, 80);
  const targetLanguage = text(body?.targetLanguage, 80);
  if (needsLanguages(serviceType)) {
    if (!documentLanguages.includes(originalLanguage as (typeof documentLanguages)[number])) return Response.json({ message: "Choose the original language." }, { status: 400 });
    if (!documentLanguages.includes(targetLanguage as (typeof documentLanguages)[number])) return Response.json({ message: "Choose the language to translate into." }, { status: 400 });
  }
  const instructions = text(body?.instructions, 4000);
  const saved = await createDocumentRequest(user, { serviceType, serviceOther, documentType, documentTitle, originalLanguage, targetLanguage, instructions });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  return Response.json({ id: saved.id, reference: saved.reference });
}
