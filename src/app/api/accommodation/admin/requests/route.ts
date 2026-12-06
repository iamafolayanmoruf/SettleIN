import { partners } from "@/lib/accommodation/partners";
import { requestStatuses } from "@/lib/accommodation/options";
import { listAccommodationRequests, updateAccommodationRequest } from "@/lib/accommodation/service";
import type { RequestStatus } from "@/lib/accommodation/types";
import { requirePermission } from "@/lib/admin/permissions";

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
    return Response.json({ request: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The request could not be updated.";
    return Response.json({ message }, { status: 400 });
  }
}
