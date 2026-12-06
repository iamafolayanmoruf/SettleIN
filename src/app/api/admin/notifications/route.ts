import { adminAccess } from "@/lib/admin/permissions";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ notifications: [], unread: 0 });
  const desks: Record<string, string> = {
    accommodation: "/admin/accommodation",
    job: "/admin/jobs",
    pickup: "/admin/pickups",
    driving: "/admin/driving",
    assistance: "/admin/assistance",
    support: "/admin/messages",
  };
  const open = await supabase.from("service_requests").select("id, kind, full_name, email, title, summary, created_at").not("status", "in", "(closed,completed,cancelled)").order("created_at", { ascending: false }).limit(1000);
  const waiting: Record<string, number> = {};
  for (const row of open.data ?? []) {
    const kind = String(row.kind ?? "");
    if (!kind) continue;
    waiting[kind] = (waiting[kind] ?? 0) + 1;
  }
  const queue = (open.data ?? []).slice(0, 12);
  return Response.json({
    unread: queue.length === 0 ? 0 : Object.values(waiting).reduce((sum, count) => sum + count, 0),
    open: waiting,
    notifications: queue.map((row) => ({
      id: row.id,
      kind: row.kind,
      title: `${row.full_name || row.email || "Member"} · ${row.title || "Request"}`,
      body: row.summary,
      href: desks[String(row.kind)] ?? "/admin",
      read: false,
      createdAt: row.created_at,
    })),
  });
}
