import { sendPartnerMail } from "@/lib/partner/mail";
import { requirePermission } from "@/lib/admin/permissions";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminToken } from "@/lib/pickup/admin-auth";
import type { ServiceKind } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const kinds = new Set(["accommodation", "pickup", "job", "assistance"]);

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
  const body = (await request.json().catch(() => null)) as { id?: string; reply?: string; status?: string } | null;
  const id = body?.id?.trim() ?? "";
  const reply = body?.reply?.trim().slice(0, 2000) ?? "";
  const status = body?.status ?? "replied";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (!reply) return Response.json({ message: "Write a reply before sending it." }, { status: 400 });
  const token = adminToken();
  if (token) await supabase.rpc("remember_admin_token", { token });
  const replied = await supabase.rpc("reply_service_request", { request_id: id, message: reply, next_status: status === "completed" ? "completed" : status === "in_progress" ? "in_progress" : "replied", token });
  if (replied.error) return Response.json({ message: replied.error.message }, { status: 400 });
  const email = typeof replied.data === "string" ? replied.data : "";
  if (email) await sendPartnerMail(email, "SettlingIN replied to your request", `${reply}\n\nOpen My bookings in your account to continue.`);
  return Response.json({ ok: true, message: email ? "Reply sent. The user can see it in their account." : "Reply saved." });
}

export type { ServiceKind };
