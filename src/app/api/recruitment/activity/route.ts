import { detailRecord } from "@/lib/requests/catalog";
import { recordServiceRequest } from "@/lib/requests/store";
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
  const jobs = await session.supabase.from("service_requests").select("id, details").eq("user_id", session.userId).eq("kind", "job");
  const matches = Object.fromEntries((jobs.data ?? []).map((row) => {
    const details = row.details && typeof row.details === "object" && !Array.isArray(row.details) ? row.details as Record<string, unknown> : {};
    return [String(row.id), typeof details.matches === "string" ? details.matches : ""];
  }));
  return Response.json({ searches: data?.searches ?? [], saved: data?.saved ?? [], matches });
}

export async function PUT(request: Request) {
  const session = await userClient();
  if (!session) return Response.json({ message: "Sign in to save this search." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as CareerActivity | null;
  const searches = Array.isArray(body?.searches) ? body.searches.slice(0, 20) : [];
  const saved = Array.isArray(body?.saved) ? body.saved.slice(0, 40) : [];
  const { error } = await session.supabase.from("career_activity").upsert({ user_id: session.userId, searches, saved, updated_at: new Date().toISOString() });
  if (error) return Response.json({ message: "The search could not be saved." }, { status: 500 });
  const account = (await session.supabase.auth.getUser()).data.user;
  const email = account?.email?.toLowerCase() ?? "";
  const profile = await session.supabase.from("profiles").select("first_name, last_name").eq("id", session.userId).maybeSingle();
  const fullName = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ");
  for (const search of searches) {
    if (!search || typeof search !== "object") continue;
    const item = search as { id?: string; city?: string; area?: string; postcode?: string; jobTypes?: string[]; employmentTypes?: string[]; experience?: string; rightToWork?: string };
    if (!item.id) continue;
    const summary = [item.city, item.area, item.postcode, ...(item.jobTypes ?? []), item.experience].filter(Boolean).join(" · ").slice(0, 500);
    await recordServiceRequest({
      id: String(item.id).slice(0, 80),
      userId: session.userId,
      email,
      fullName,
      kind: "job",
      title: "Job request",
      summary,
      details: detailRecord({
        city: [item.city, item.area, item.postcode].filter(Boolean).join(", "),
        jobType: (item.jobTypes ?? []).join(", "),
        industry: (item.employmentTypes ?? []).join(", "),
        experience: item.experience,
        position: (item.jobTypes ?? []).join(", "),
        requirements: item.rightToWork,
      }),
    });
  }
  return Response.json({ searches, saved });
}
