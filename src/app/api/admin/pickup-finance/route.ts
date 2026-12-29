import { requirePermission } from "@/lib/admin/permissions";
import { adminFinanceRecords, listFinanceEvents } from "@/lib/pickup/finance";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("payments");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  return Response.json({
    records: await adminFinanceRecords(),
    events: await listFinanceEvents(),
  });
}
