import { fromServiceRow } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to see your requests." }, { status: 401 });
  const { data, error } = await supabase.from("service_requests").select("*, request_messages(id, author_role, author_name, body, created_at)").order("created_at", { ascending: false });
  if (error) return Response.json({ message: error.message }, { status: 500 });
  return Response.json({ requests: (data ?? []).map((row) => fromServiceRow(row)) });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to reply." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; message?: string } | null;
  const id = body?.id?.trim() ?? "";
  const message = body?.message?.trim().slice(0, 2000) ?? "";
  if (!id || !message) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
  const sent = await supabase.rpc("send_request_message", { request_id: id, message, token: "", author_name: "" });
  if (sent.error) return Response.json({ message: sent.error.message }, { status: 400 });
  return Response.json({ ok: true });
}
