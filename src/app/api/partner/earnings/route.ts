import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const listed = await supabase.rpc("list_my_driver_earnings");
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const balance = typeof listed.data === "string" ? JSON.parse(listed.data) : listed.data;
  return Response.json({ balance });
}
