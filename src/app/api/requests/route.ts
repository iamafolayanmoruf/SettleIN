import { listMyAccommodationRequests } from "@/lib/accommodation/service";
import type { AccommodationRequest } from "@/lib/accommodation/types";
import { listBookings } from "@/lib/pickup/store";
import type { PickupBooking } from "@/lib/pickup/types";
import { hideRemovalsDriverContact } from "@/lib/removals/workflow";
import { fromServiceRow } from "@/lib/requests/store";
import type { ServiceRequest } from "@/lib/requests/shared";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function blankRequest(input: Pick<ServiceRequest, "id" | "userId" | "email" | "fullName" | "kind" | "title" | "summary" | "status" | "createdAt" | "details">): ServiceRequest {
  return {
    ...input,
    adminReply: "",
    repliedAt: "",
    closedAt: "",
    assignee: "",
    completionSummary: "",
    history: null,
    messages: [],
  };
}

function fromStay(stay: AccommodationRequest): ServiceRequest {
  return blankRequest({
    id: stay.id,
    userId: stay.userId,
    email: stay.email,
    fullName: stay.fullName,
    kind: "accommodation",
    title: "Accommodation",
    summary: [stay.city, stay.area, stay.accommodationType, stay.budget].filter(Boolean).join(" · "),
    status: stay.status,
    createdAt: stay.createdAt,
    details: {
      destination: stay.city,
      area: stay.area,
      checkIn: stay.moveInDate,
      stay: stay.stayLength,
      guests: stay.occupants,
      budget: stay.budget,
      type: stay.accommodationType,
      requirements: stay.notes,
    },
  });
}

function fromPickup(booking: PickupBooking): ServiceRequest {
  const name = `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim();
  return blankRequest({
    id: booking.id,
    userId: "",
    email: booking.passenger.email,
    fullName: name,
    kind: "pickup",
    title: "Airport pickup",
    summary: [booking.flight.airportLabel, booking.destination.label, booking.flight.flightNumber].filter(Boolean).join(" · "),
    status: booking.status,
    createdAt: booking.createdAt,
    details: {
      pickupDate: booking.flight.arrivalDate,
      pickupTime: booking.flight.arrivalTime,
      airport: booking.flight.airportLabel,
      flight: booking.flight.flightNumber,
      dropOff: booking.destination.label,
      passengers: String(booking.flight.passengers),
      luggage: String(booking.flight.largeBags + booking.flight.cabinBags),
      driverName: booking.driver?.name ?? "",
      driverPhone: booking.driver?.phone ?? "",
      driverPlate: booking.driver?.registration ?? "",
    },
  });
}

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to see your requests." }, { status: 401 });
  const { data, error } = await supabase.from("service_requests").select("*, request_messages(id, author_role, author_name, body, created_at)").order("created_at", { ascending: false });
  if (error) return Response.json({ message: error.message }, { status: 500 });
  const requests = (data ?? []).map((row) => hideRemovalsDriverContact(fromServiceRow(row)));
  const seen = new Set(requests.map((item) => item.id));
  const stays = await listMyAccommodationRequests(user.id, user.email ?? "");
  for (const stay of stays) {
    if (seen.has(stay.id)) continue;
    requests.push(fromStay(stay));
    seen.add(stay.id);
  }
  const email = (user.email ?? "").toLowerCase();
  if (email) {
    const bookings = (await listBookings()).filter((booking) => booking.passenger.email.toLowerCase() === email && booking.status !== "awaiting_payment");
    for (const booking of bookings) {
      if (seen.has(booking.id)) continue;
      requests.push(fromPickup(booking));
      seen.add(booking.id);
    }
  }
  requests.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  return Response.json({ requests });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to reply." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; message?: string } | null;
  const id = body?.id?.trim() ?? "";
  const message = body?.message?.trim().slice(0, 2000) ?? "";
  if (!id || !message) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
  const sent = await supabase.rpc("send_request_message", { request_id: id, message, token: "", author_name: "" });
  if (sent.error) return Response.json({ message: sent.error.message }, { status: 400 });
  return Response.json({ ok: true });
}
