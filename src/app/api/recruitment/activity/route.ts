import { createSupabaseServer } from "@/lib/supabase/server";
import type { CareerActivity } from "@/lib/recruitment/activity";

export const dynamic = "force-dynamic";

async function userClient() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email_confirmed_at) return null;
  return { supabase, userId: data.user.id };
}

export async function GET() {
  const session = await userClient();
  if (!session) return Response.json({ searches: [], saved: [] });
  const { data } = await session.supabase.from("career_activity").select("searches, saved").eq("user_id", session.userId).maybeSingle();
  return Response.json({ searches: data?.searches ?? [], saved: data?.saved ?? [] });
}

export async function PUT(request: Request) {
  const session = await userClient();
  if (!session) return Response.json({ message: "Sign in to save this search." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as CareerActivity | null;
  const searches = Array.isArray(body?.searches) ? body.searches.slice(0, 20) : [];
  const saved = Array.isArray(body?.saved) ? body.saved.slice(0, 40) : [];
  const { error } = await session.supabase.from("career_activity").upsert({ user_id: session.userId, searches, saved, updated_at: new Date().toISOString() });
  if (error) return Response.json({ message: "The search could not be saved." }, { status: 500 });
  return Response.json({ searches, saved });
}
