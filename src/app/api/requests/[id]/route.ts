import { listMyAccommodationRequests } from "@/lib/accommodation/service";
import { withDriverPhotos } from "@/lib/pickup/photos";
import { getBooking } from "@/lib/pickup/store";
import { buildRequestDetail } from "@/lib/requests/detail";
import { hideRemovalsDriverContact } from "@/lib/removals/workflow";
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
    const request = hideRemovalsDriverContact(fromServiceRow(data));
    const accommodation = request.kind === "accommodation"
      ? (await listMyAccommodationRequests(user.id, user.email)).find((item) => item.id === id) ?? null
      : null;
    if (request.details.driverPhoto || request.details.driverCar) {
      const photo = await withDriverPhotos(supabase, { name: request.details.driverName || "Driver", rating: 5, model: request.details.driverModel || "", registration: request.details.driverPlate || "", phone: request.details.driverPhone || "", initials: "D", etaMinutes: 15, photoPath: request.details.driverPhoto, carPhotoPath: request.details.driverCar, photoUrl: request.details.driverPhotoUrl });
      if (photo?.photoUrl) request.details.driverPhotoUrl = photo.photoUrl;
      if (photo?.carPhotoUrl) request.details.driverCarUrl = photo.carPhotoUrl;
    }
    const pickupBooking = request.kind === "pickup" ? await ownedPickup(id, user.email) : null;
    const pickup = pickupBooking?.driver ? { ...pickupBooking, driver: await withDriverPhotos(supabase, pickupBooking.driver) } : pickupBooking;
    const detail = buildRequestDetail({ request, accommodation, pickup });
    if (!detail) return Response.json({ message: "That request could not be found." }, { status: 404 });
    const messages = request.messages.length > 0 ? request.messages : request.summary ? [{ id: "opening", role: "user" as const, name: request.fullName || "You", body: request.summary, createdAt: request.createdAt }] : [];
    return Response.json({ detail, messages });
  }

  const stored = await ownedPickup(id, user.email);
  const pickup = stored?.driver ? { ...stored, driver: await withDriverPhotos(supabase, stored.driver) } : stored;
  const detail = pickup ? buildRequestDetail({ pickup }) : null;
  if (!detail) return Response.json({ message: "That request could not be found." }, { status: 404 });
  return Response.json({ detail, messages: [] });
}

async function ownedPickup(id: string, email: string) {
  const booking = await getBooking(id);
  if (!booking || booking.passenger.email.toLowerCase() !== email.toLowerCase()) return null;
  const { customerBookingView } = await import("@/lib/pickup/finance");
  return customerBookingView(booking);
}
