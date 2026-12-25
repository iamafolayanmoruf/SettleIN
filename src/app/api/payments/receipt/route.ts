import { signedInCvUser } from "@/lib/cv/auth";
import { paymentServiceLabel, paymentStatusLabel } from "@/lib/payments/catalog";
import { loadPayment } from "@/lib/payments/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to download a receipt." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  const payment = id ? await loadPayment(id) : null;
  if (!payment || payment.userId !== user.id) return Response.json({ message: "That receipt could not be found." }, { status: 404 });
  if (!payment.receiptNumber && payment.status !== "paid") return Response.json({ message: "A receipt is available after the payment is verified." }, { status: 400 });
  const body = [
    "SettlingIN payment receipt",
    `Receipt: ${payment.receiptNumber || payment.id}`,
    `Payment reference: ${payment.paymentReference}`,
    `Request ID: ${payment.requestId}`,
    `Service: ${paymentServiceLabel(payment.service)}`,
    `Amount: £${(payment.amountPence / 100).toFixed(2)} ${payment.currency.toUpperCase()}`,
    `Status: ${paymentStatusLabel(payment.status)}`,
    `Transaction: ${payment.transactionId || "Pending"}`,
    `Paid at: ${payment.paidAt || "Pending"}`,
  ].join("\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${payment.receiptNumber || payment.id}.txt"`,
    },
  });
}
