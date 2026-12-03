import { sendPartnerMail } from "@/lib/partner/mail";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { fromServiceRow, type ServiceKind } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const kinds = new Set(["accommodation", "pickup", "job", "assistance"]);

export async function GET(request: Request) {
  if (!(await isAdmin())) return Response.json({ message: "Sign in as an admin to see requests." }, { status: 401 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const kind = new URL(request.url).searchParams.get("kind") ?? "";
  let query = supabase.from("service_requests").select("*").order("created_at", { ascending: false });
  if (kinds.has(kind)) query = query.eq("kind", kind);
  const { data, error } = await query;
  if (error) return Response.json({ message: error.message }, { status: 500 });
  return Response.json({ requests: (data ?? []).map((row) => fromServiceRow(row)) });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ message: "Sign in as an admin to reply." }, { status: 401 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { id?: string; reply?: string; status?: string } | null;
  const id = body?.id?.trim() ?? "";
  const reply = body?.reply?.trim().slice(0, 2000) ?? "";
  const status = body?.status ?? "replied";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (!reply) return Response.json({ message: "Write a reply before sending it." }, { status: 400 });
  const replied = await supabase.rpc("reply_service_request", { request_id: id, message: reply, next_status: status === "completed" ? "completed" : status === "in_progress" ? "in_progress" : "replied" });
  if (replied.error) return Response.json({ message: replied.error.message }, { status: 400 });
  const email = typeof replied.data === "string" ? replied.data : "";
  if (email) await sendPartnerMail(email, "SettlingIN replied to your request", `${reply}\n\nOpen My bookings in your account to continue.`);
  return Response.json({ ok: true, message: email ? "Reply sent. The user can see it in their account." : "Reply saved." });
}

export type { ServiceKind };
