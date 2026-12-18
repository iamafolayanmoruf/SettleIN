import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to open the chat." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) return Response.json({ messages: [] });
  const listed = await supabase.rpc("driver_job_messages", { job_id: id });
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const parsed = typeof listed.data === "string" ? JSON.parse(listed.data) as unknown : listed.data;
  return Response.json({ messages: Array.isArray(parsed) ? parsed : [] });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to send a message." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; message?: string } | null;
  const id = body?.id?.trim() ?? "";
  const message = body?.message?.trim() ?? "";
  if (!id || !message) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
  const sent = await supabase.rpc("send_driver_job_message", { job_id: id, message });
  if (sent.error) return Response.json({ message: sent.error.message }, { status: 400 });
  return Response.json({ ok: true });
}
