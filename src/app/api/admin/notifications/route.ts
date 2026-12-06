import { adminAccess } from "@/lib/admin/permissions";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ notifications: [], unread: 0 });
  const [listed, unread] = await Promise.all([
    supabase.from("admin_notifications").select("id, kind, title, body, href, read, created_at").order("created_at", { ascending: false }).limit(12),
    supabase.from("admin_notifications").select("id", { count: "exact", head: true }).eq("read", false),
  ]);
  return Response.json({
    unread: unread.count ?? 0,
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
