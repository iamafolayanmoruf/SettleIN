import { listMyAccommodationRequests } from "@/lib/accommodation/service";
import { getBooking } from "@/lib/pickup/store";
import { buildRequestDetail } from "@/lib/requests/detail";
import { fromServiceRow } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user?.email) return Response.json({ message: "Sign in to see this request." }, { status: 401 });

  const { data, error } = await supabase
    .from("service_requests")
    .select("*, request_messages(id, author_role, author_name, body, created_at)")
    .eq("id", id)
    .maybeSingle();
  if (error) return Response.json({ message: error.message }, { status: 500 });

  if (data && (!data.user_id || data.user_id === user.id)) {
    const request = fromServiceRow(data);
    const accommodation = request.kind === "accommodation"
      ? (await listMyAccommodationRequests(user.id, user.email)).find((item) => item.id === id) ?? null
      : null;
    const pickup = request.kind === "pickup" ? await ownedPickup(id, user.email) : null;
    const detail = buildRequestDetail({ request, accommodation, pickup });
    if (!detail) return Response.json({ message: "That request could not be found." }, { status: 404 });
    const messages = request.messages.length > 0 ? request.messages : request.summary ? [{ id: "opening", role: "user" as const, name: request.fullName || "You", body: request.summary, createdAt: request.createdAt }] : [];
    return Response.json({ detail, messages });
  }

  const pickup = await ownedPickup(id, user.email);
  const detail = pickup ? buildRequestDetail({ pickup }) : null;
  if (!detail) return Response.json({ message: "That request could not be found." }, { status: 404 });
  return Response.json({ detail, messages: [] });
}

async function ownedPickup(id: string, email: string) {
  const booking = await getBooking(id);
  if (!booking || booking.passenger.email.toLowerCase() !== email.toLowerCase()) return null;
  return booking;
}
