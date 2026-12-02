import { partners } from "@/lib/accommodation/partners";
import { requestStatuses } from "@/lib/accommodation/options";
import { listAccommodationRequests, updateAccommodationRequest } from "@/lib/accommodation/service";
import type { RequestStatus } from "@/lib/accommodation/types";
import { isAdmin } from "@/lib/pickup/admin-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return Response.json({ message: "The accommodation desk is locked." }, { status: 401 });
  const requests = await listAccommodationRequests();
  return Response.json({ requests, partners });
}

export async function PATCH(request: Request) {
  if (!(await isAdmin())) return Response.json({ message: "The accommodation desk is locked." }, { status: 401 });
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
