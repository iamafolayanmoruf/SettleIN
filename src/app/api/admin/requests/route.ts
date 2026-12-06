import { sendPartnerMail } from "@/lib/partner/mail";
import { requirePermission } from "@/lib/admin/permissions";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminToken } from "@/lib/pickup/admin-auth";
import type { ServiceKind } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const kinds = new Set(["accommodation", "pickup", "job", "assistance", "driving", "support", "closed"]);

export async function GET(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const kind = new URL(request.url).searchParams.get("kind") ?? "";
  const listed = await listAdminServiceRequests(kinds.has(kind) ? kind : "");
  return Response.json({ requests: listed.requests, message: listed.message });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  await supabase.auth.getUser();
  const body = (await request.json().catch(() => null)) as { id?: string; reply?: string; action?: string } | null;
  const id = body?.id?.trim() ?? "";
  const reply = body?.reply?.trim().slice(0, 2000) ?? "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  const token = adminToken();
  if (token) await supabase.rpc("remember_admin_token", { token });
  const { data: auth } = await supabase.auth.getUser();
  const profile = auth.user ? await supabase.from("profiles").select("first_name, last_name").eq("id", auth.user.id).maybeSingle() : { data: null };
  const adminName = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ") || gate.access.email || "SettlingIN";
  if (body?.action === "close") {
    const closed = await supabase.rpc("close_service_request", { request_id: id, token });
    if (closed.error) return Response.json({ message: closed.error.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request finished. It is now in Past Request Inbox." });
  }
  if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
  const replied = await supabase.rpc("send_request_message", { request_id: id, message: reply, token, author_name: adminName });
  if (replied.error) return Response.json({ message: replied.error.message }, { status: 400 });
  const email = typeof replied.data === "string" ? replied.data : "";
  if (email) await sendPartnerMail(email, "SettlingIN replied to your request", `${adminName}: ${reply}\n\nOpen My bookings in your account to read the chat.`);
  return Response.json({ ok: true, message: "Reply sent. The user can see it in their account." });
}

export type { ServiceKind };
