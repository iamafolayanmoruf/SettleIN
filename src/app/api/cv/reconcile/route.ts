import { requirePermission } from "@/lib/admin/permissions";
import { reconcileOpenCvPayments } from "@/lib/cv/payments";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const auth = request.headers.get("authorization");
  if (secret && auth === `Bearer ${secret}`) {
    return Response.json(await reconcileOpenCvPayments());
  }
  const gate = await requirePermission(["payments", "bookings"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json(await reconcileOpenCvPayments());
}

export async function POST(request: Request) {
  return GET(request);
}
