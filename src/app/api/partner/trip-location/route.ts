import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as the assigned driver." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; latitude?: number; longitude?: number; speed?: number | null; accuracy?: number | null; heading?: number | null } | null;
  const id = body?.id?.trim() ?? "";
  if (!id) return Response.json({ message: "Choose a trip." }, { status: 400 });
  const saved = await supabase.rpc("record_trip_location", {
    job_id: id,
    lat: Number(body?.latitude),
    lng: Number(body?.longitude),
    spd: body?.speed == null ? null : Number(body.speed),
    acc: body?.accuracy == null ? null : Number(body.accuracy),
    hdg: body?.heading == null || !Number.isFinite(Number(body.heading)) ? null : Number(body.heading),
  });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  return Response.json({ ok: true });
}
