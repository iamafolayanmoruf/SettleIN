import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ ok: false }, { status: 401 });
  const touched = await supabase.rpc("touch_presence");
  if (touched.error) return Response.json({ ok: false }, { status: 400 });
  return Response.json({ ok: true, seenAt: touched.data });
}
