import { adminAccess } from "@/lib/admin/permissions";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ notifications: [], unread: 0 });
  const [listed, unread, open] = await Promise.all([
    supabase.from("admin_notifications").select("id, kind, title, body, href, read, created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("admin_notifications").select("id", { count: "exact", head: true }).eq("read", false),
    supabase.from("service_requests").select("kind").not("status", "in", "(closed,completed,cancelled)").limit(1000),
  ]);
  const waiting: Record<string, number> = {};
  for (const row of open.data ?? []) {
    const kind = String(row.kind ?? "");
    if (!kind) continue;
    waiting[kind] = (waiting[kind] ?? 0) + 1;
  }
  return Response.json({
    unread: unread.count ?? 0,
    open: waiting,
    notifications: (listed.data ?? []).map((row) => ({
      id: row.id,
      kind: row.kind,
      title: row.title,
      body: row.body,
      href: row.href,
      read: row.read === true,
      createdAt: row.created_at,
    })),
  });
}
