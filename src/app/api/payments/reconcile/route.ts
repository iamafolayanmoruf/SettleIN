import { requirePermission } from "@/lib/admin/permissions";
import { reconcileOpenCvPayments } from "@/lib/cv/payments";
import { reconcileOpenPayments } from "@/lib/payments/engine";

export const dynamic = "force-dynamic";

async function run() {
  const platform = await reconcileOpenPayments();
  const cv = await reconcileOpenCvPayments();
  return { platform, cv };
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const auth = request.headers.get("authorization");
  if (secret && auth === `Bearer ${secret}`) return Response.json(await run());
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json(await run());
}

export async function POST(request: Request) {
  return GET(request);
}
