import { readAudit } from "@/lib/admin/audit";
import { hasPermission } from "@/lib/admin/rbac";
import { adminAccess } from "@/lib/admin/permissions";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  if (!access.super && !hasPermission(access.permissions, "audit.view")) {
    return NextResponse.json({ message: "Access Denied – You do not have permission to access this page." }, { status: 403 });
  }
  const client = createServiceClient() ?? (await createSupabaseServer());
  const database = client ? await client.from("admin_audit").select("*").order("at", { ascending: false }).limit(300) : { data: [] };
  const rows = (database.data ?? []).filter((row) => row.archived !== true).map((row) => ({
    id: String(row.id),
    at: String(row.at ?? ""),
    admin: String(row.admin_name ?? ""),
    role: String(row.admin_role ?? ""),
    action: String(row.action ?? ""),
    target: String(row.target ?? ""),
    ip: String(row.ip ?? ""),
    device: String(row.device ?? ""),
    status: String(row.status ?? "ok"),
  }));
  const seen = new Set(rows.map((row) => `${row.action}|${row.target}|${row.admin}|${row.at.slice(0, 16)}`));
  for (const entry of await readAudit()) {
    const key = `${entry.action}|${entry.target}|${entry.admin}|${entry.at.slice(0, 16)}`;
    if (seen.has(key)) continue;
    rows.push(entry);
  }
  rows.sort((a, b) => b.at.localeCompare(a.at));
  return NextResponse.json({ logs: rows.slice(0, 300) });
}
