import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const { data } = await supabase.from("profiles").select("partner_online, partner_sms").eq("id", user.id).maybeSingle();
  return Response.json({ online: Boolean(data?.partner_online), sms: Boolean(data?.partner_sms) });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in as a driver partner." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { online?: boolean; sms?: boolean } | null;
  const saved = await supabase.rpc("set_partner_online", { is_online: Boolean(body?.online), sms_enabled: body?.sms ?? null });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  return Response.json({ online: Boolean(body?.online) });
}
