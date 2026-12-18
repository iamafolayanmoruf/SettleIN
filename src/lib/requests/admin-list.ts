import { adminToken } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { fromServiceRow, type ServiceRequest } from "./store";

export async function listAdminServiceRequests(kind = "", options?: { messages?: boolean }) {
  const messages = options?.messages !== false;
  const supabase = await createSupabaseServer();
  if (!supabase) return { requests: [] as ServiceRequest[], message: "The database is not connected." };
  await supabase.auth.getUser();
  const token = adminToken();
  if (token) await supabase.rpc("remember_admin_token", { token });
  const listed = await supabase.rpc("admin_read_service_requests", { filter: kind, token, include_messages: messages });
  if (!listed.error && listed.data === null) {
    return { requests: [], message: "Sign in with the SettlingIN admin email once so this desk can keep loading requests." };
  }
  if (!listed.error && Array.isArray(listed.data)) {
    const requests = listed.data.map((row) => fromServiceRow(row as Parameters<typeof fromServiceRow>[0]));
    if (requests.length === 0) return { requests, message: kind === "closed" ? "No ended chats yet." : "No open requests yet." };
    return { requests, message: "" };
  }
  const columns = messages ? "*, request_messages(id, author_role, author_name, body, created_at)" : "id, user_id, email, full_name, kind, title, summary, status, admin_reply, replied_at, closed_at, created_at, details, assignee, completion_summary, history";
  let query = supabase.from("service_requests").select(columns).order("created_at", { ascending: false });
  if (kind === "closed") query = query.in("status", ["closed", "completed", "cancelled"]);
  else if (kind === "pickup") query = query.eq("kind", "pickup").neq("status", "cancelled");
  else {
    query = query.not("status", "in", "(closed,completed,cancelled)");
    if (kind) query = query.eq("kind", kind);
  }
  const { data, error } = await query;
  if (error) return { requests: [] as ServiceRequest[], message: listed.error?.message || error.message };
  const requests = (data ?? []).map((row) => fromServiceRow(row as unknown as Parameters<typeof fromServiceRow>[0]));
  if (requests.length === 0) return { requests, message: "Sign in with the SettlingIN admin email once so this desk can keep loading requests." };
  return { requests, message: "" };
}
