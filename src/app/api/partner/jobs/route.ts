import { withDriverPhotos } from "@/lib/pickup/photos";
import type { DriverProfile } from "@/lib/pickup/types";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const listed = await supabase.rpc("list_driver_jobs");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const parsed = typeof listed.data === "string" ? JSON.parse(listed.data) as unknown : listed.data;
  const jobs = Array.isArray(parsed) ? parsed : [];
  return Response.json({ jobs });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string } | null;
  const id = body?.id?.trim() ?? "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action === "start") {
    const started = await supabase.rpc("driver_start_trip", { job_id: id });
    if (started.error) return Response.json({ message: started.error.message }, { status: 400 });
    return Response.json({ booking: started.data });
  }
  if (body?.action === "deliver") {
    const delivered = await supabase.rpc("driver_complete_trip", { job_id: id });
    if (delivered.error) return Response.json({ message: delivered.error.message }, { status: 400 });
    return Response.json({ earning: delivered.data });
  }
  const accepted = await supabase.rpc("accept_driver_job", { job_id: id });
  if (accepted.error) return Response.json({ message: accepted.error.message }, { status: 400 });
  const driver = await withDriverPhotos(supabase, accepted.data as DriverProfile);
  return Response.json({ driver });
}
