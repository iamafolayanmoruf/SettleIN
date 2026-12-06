import { adminToken } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { fromServiceRow, type ServiceRequest } from "./store";

export async function listAdminServiceRequests(kind = "") {
  const supabase = await createSupabaseServer();
  if (!supabase) return { requests: [] as ServiceRequest[], message: "The database is not connected." };
  await supabase.auth.getUser();
  const token = adminToken();
  if (token) await supabase.rpc("remember_admin_token", { token });
  const listed = await supabase.rpc("admin_read_service_requests", { filter: kind, token });
  if (!listed.error && listed.data === null) {
    return { requests: [], message: "Sign in with the SettlingIN admin email once so this desk can keep loading requests." };
  }
  if (!listed.error && Array.isArray(listed.data)) {
    const requests = listed.data.map((row) => fromServiceRow(row as Parameters<typeof fromServiceRow>[0]));
    if (requests.length === 0) return { requests, message: kind === "closed" ? "No ended chats yet." : "No open requests yet." };
    return { requests, message: "" };
  }
  let query = supabase.from("service_requests").select("*, request_messages(id, author_role, author_name, body, created_at)").order("created_at", { ascending: false });
  if (kind === "closed") query = query.eq("status", "closed");
  else {
    query = query.neq("status", "closed");
    if (kind) query = query.eq("kind", kind);
  }
  const { data, error } = await query;
  if (error) return { requests: [] as ServiceRequest[], message: listed.error?.message || error.message };
  const requests = (data ?? []).map((row) => fromServiceRow(row as Parameters<typeof fromServiceRow>[0]));
  if (requests.length === 0) return { requests, message: "Sign in with the SettlingIN admin email once so this desk can keep loading requests." };
  return { requests, message: "" };
}
