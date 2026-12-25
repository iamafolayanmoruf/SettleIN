import { signedInCvUser } from "@/lib/cv/auth";
import { formatPounds } from "@/lib/assistance/catalog";
import { loadAssistantBooking } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to download this receipt." }, { status: 401 });
  const { id } = await context.params;
  const booking = await loadAssistantBooking(id, "member");
  if (!booking || booking.userId !== user.id || booking.paymentStatus !== "paid") return Response.json({ message: "That receipt is not available yet." }, { status: 404 });
  const text = [
    "SettlingIN payment receipt",
    `Receipt: ${booking.receiptNumber || booking.reference}`,
    `Booking: ${booking.reference}`,
    "Service: Personal Assistant",
    `Assistant: ${booking.assistantName}`,
    `Amount: ${formatPounds(booking.amountPence)}`,
    `Paid: ${booking.paidAt || ""}`,
  ].join("\n");
  return new Response(text, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${booking.reference}-receipt.txt"`,
    },
  });
}
