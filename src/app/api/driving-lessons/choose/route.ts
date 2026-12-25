import { saveAccountNotice } from "@/lib/notifications/save";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in before choosing an instructor." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: unknown; instructorId?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  const instructorId = typeof body?.instructorId === "string" ? body.instructorId.trim() : "";
  if (!id || !instructorId) return Response.json({ message: "Choose an instructor." }, { status: 400 });
  const chosen = await supabase.rpc("choose_driving_instructor", { request_id: id, instructor_id: instructorId });
  if (chosen.error) return Response.json({ message: chosen.error.message }, { status: 400 });
  await saveAccountNotice(supabase, { accountId: user.id, title: "Instructor contact details available", body: "You chose a driving instructor. Open My Requests to see their contact details and lesson information.", category: "Driving Lessons", href: "/dashboard/bookings" });
  return Response.json({ ok: true, message: "Instructor chosen. Your lessons can start from here." });
}
