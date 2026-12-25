import { signedInCvUser } from "@/lib/cv/auth";
import { documentPriceLabel, documentServiceLabel } from "@/lib/documents/catalog";
import { loadDocumentRequest } from "@/lib/documents/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to download this receipt." }, { status: 401 });
  const { id } = await context.params;
  const request = await loadDocumentRequest(id);
  if (!request || request.userId !== user.id || request.paymentStatus !== "paid") return Response.json({ message: "That receipt is not available yet." }, { status: 404 });
  const text = [
    "SettlingIN payment receipt",
    `Receipt: ${request.receiptNumber || request.reference}`,
    `Request: ${request.reference}`,
    `Service: ${documentServiceLabel(request.serviceType)}`,
    `Document: ${request.documentTitle}`,
    `Amount: ${documentPriceLabel}`,
    `Paid: ${request.paidAt || ""}`,
    `Payment reference: ${request.paymentReference}`,
  ].join("\n");
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${request.reference}-receipt.txt"`,
    },
  });
}
