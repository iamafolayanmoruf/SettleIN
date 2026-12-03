import { fromServiceRow } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to see your requests." }, { status: 401 });
  const { data, error } = await supabase.from("service_requests").select("*").order("created_at", { ascending: false });
  if (error) return Response.json({ message: error.message }, { status: 500 });
  return Response.json({ requests: (data ?? []).map((row) => fromServiceRow(row)) });
}
