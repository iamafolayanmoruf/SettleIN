import { paymentsReady } from "@/lib/pickup/payments";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ stripe: paymentsReady() });
}
