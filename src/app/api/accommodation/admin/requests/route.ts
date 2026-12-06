import { partners } from "@/lib/accommodation/partners";
import { requestStatuses } from "@/lib/accommodation/options";
import { listAccommodationRequests, updateAccommodationRequest } from "@/lib/accommodation/service";
import type { RequestStatus } from "@/lib/accommodation/types";
import { requirePermission } from "@/lib/admin/permissions";
import { adminToken } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const requests = await listAccommodationRequests();
  return Response.json({ requests, partners });
}

export async function PATCH(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as {
    id?: string;
    status?: RequestStatus;
    partnerId?: string;
    partnerName?: string;
    internalNotes?: string;
  } | null;
  if (!body?.id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body.status && !requestStatuses.includes(body.status)) return Response.json({ message: "Choose a valid status." }, { status: 400 });
  try {
    const saved = await updateAccommodationRequest(body.id, {
      status: body.status,
      partnerId: body.partnerId,
      partnerName: body.partnerName,
      internalNotes: body.internalNotes,
    });
    if (saved.status === "completed" || saved.status === "cancelled") {
      const supabase = await createSupabaseServer();
      const token = adminToken();
      if (supabase && token) await supabase.rpc("remember_admin_token", { token });
      if (supabase) await supabase.rpc("close_service_request", { request_id: saved.id, token });
    }
    return Response.json({ request: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The request could not be updated.";
    return Response.json({ message }, { status: 400 });
  }
}
