import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
import { accommodationSchema } from "@/lib/accommodation/schema";
import { createAccommodationRequest, listMyAccommodationRequests, newRequestId } from "@/lib/accommodation/service";
import type { AccommodationRequest } from "@/lib/accommodation/types";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function signedInUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  return user;
}

export async function GET() {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Sign in with a confirmed email to see your requests." }, { status: 401 });
  const requests = await listMyAccommodationRequests(user.id, user.email);
  return Response.json({ requests });
}

export async function POST(request: Request) {
  const user = await signedInUser();
  if (!user?.email) return Response.json({ message: "Confirm your email before sending an accommodation request." }, { status: 401 });
  const body = await request.json().catch(() => null);
  const parsed = accommodationSchema.safeParse(body);
  if (!parsed.success) return Response.json({ message: parsed.error.issues[0]?.message ?? "Check the form and try again." }, { status: 400 });
  if (parsed.data.email.trim().toLowerCase() !== user.email.toLowerCase()) {
    return Response.json({ message: "Use the email address on your SettlingIN account." }, { status: 400 });
  }
  const record: AccommodationRequest = {
    ...parsed.data,
    id: newRequestId(),
    userId: user.id,
    area: parsed.data.area,
    university: parsed.data.student ? parsed.data.university : "",
    status: "submitted",
    partnerId: "",
    partnerName: "",
    internalNotes: "",
    createdAt: new Date().toISOString(),
  };
  const saved = await createAccommodationRequest(record);
  await recordServiceRequest({
    id: saved.id,
    userId: user.id,
    email: user.email,
    fullName: saved.fullName,
    kind: "accommodation",
    title: "New accommodation request",
    summary: `${saved.city}${saved.area ? ` · ${saved.area}` : ""} · ${saved.accommodationType} · ${saved.budget}`,
    details: detailRecord({
      destination: saved.city,
      area: saved.area,
      checkIn: saved.moveInDate,
      stay: saved.stayLength,
      guests: saved.occupants,
      budget: saved.budget,
      type: saved.accommodationType,
      requirements: saved.notes,
      phone: saved.phone,
    }),
  });
  return Response.json({ request: saved });
}
