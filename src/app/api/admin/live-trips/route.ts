import { adminAccess, hasPermission } from "@/lib/admin/permissions";
import { writeAudit, clientDevice, clientIp } from "@/lib/admin/audit";
import { createSupabaseServer } from "@/lib/supabase/server";
import { settleCompletedPickup } from "@/lib/pickup/finance";
import { listLiveTrips } from "@/lib/pickup/tracking";

export const dynamic = "force-dynamic";

async function requireTripAdmin() {
  const access = await adminAccess();
  if (!access.admin) return { access, error: Response.json({ message: "The admin session has expired." }, { status: 401 }) };
  if (!access.super && !hasPermission(access.permissions, ["pickup.tracking", "pickup.locations"])) return { access, error: Response.json({ message: "Your role cannot do that." }, { status: 403 }) };
  return { access, error: null };
}

export async function GET(request: Request) {
  const gate = await requireTripAdmin();
  if (gate.error) return gate.error;
  const url = new URL(request.url);
  const history = url.searchParams.get("history") === "1";
  const bookingId = url.searchParams.get("bookingId")?.trim() ?? "";
  const trips = await listLiveTrips(history);
  if (bookingId) {
    const trip = trips.find((item) => item.id === bookingId) ?? (await listLiveTrips(true)).find((item) => item.id === bookingId) ?? null;
    if (!trip) return Response.json({ message: "That trip could not be found." }, { status: 404 });
    await writeAudit({ admin: gate.access.email, role: gate.access.roleLabel, action: "View trip location history", target: trip.reference, ip: clientIp(request), device: clientDevice(request), status: "ok" });
    return Response.json({ trip });
  }
  return Response.json({ trips });
}

export async function POST(request: Request) {
  const gate = await requireTripAdmin();
  if (gate.error) return gate.error;
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string } | null;
  const id = body?.id?.trim() ?? "";
  if (!id || body?.action !== "close") return Response.json({ message: "Choose a live trip to close." }, { status: 400 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The trip could not be closed." }, { status: 500 });
  const closed = await supabase.rpc("admin_close_pickup_trip", { job_id: id });
  if (closed.error) return Response.json({ message: closed.error.message }, { status: 400 });
  await settleCompletedPickup(id, gate.access.email || "Administrator");
  await writeAudit({ admin: gate.access.email, role: gate.access.roleLabel, action: "Manually close airport pickup trip", target: id, ip: clientIp(request), device: clientDevice(request), status: "ok" });
  return Response.json({ ok: true });
}
