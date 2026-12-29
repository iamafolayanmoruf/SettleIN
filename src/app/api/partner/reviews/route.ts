import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a partner to see reviews." }, { status: 401 });
  const listed = await supabase.rpc("partner_trip_reviews");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const parsed = typeof listed.data === "string" ? JSON.parse(listed.data) as unknown : listed.data;
  const reviews = Array.isArray(parsed) ? parsed : [];
  return Response.json({ reviews });
}
