import { requirePermission } from "@/lib/admin/permissions";
import { setPartnerVerified } from "@/lib/pickup/verification";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requirePermission(["verification", "bookings", "partners"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { partnerId?: string; verified?: boolean } | null;
  const partnerId = body?.partnerId?.trim() || "";
  if (!partnerId || typeof body?.verified !== "boolean") return Response.json({ message: "Choose a partner and a verification action." }, { status: 400 });
  const result = await setPartnerVerified(partnerId, body.verified, gate.access.email || "Administrator");
  if (!result.ok) return Response.json({ message: result.message }, { status: 422 });
  return Response.json({ badge: result.badge });
}
