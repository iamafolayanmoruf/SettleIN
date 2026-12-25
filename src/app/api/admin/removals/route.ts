import { requirePermission } from "@/lib/admin/permissions";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const listed = await supabase
    .from("profiles")
    .select("id, first_name, last_name, phone, partner_role, verification_status, account_type")
    .eq("account_type", "partner")
    .eq("verification_status", "approved")
    .order("first_name", { ascending: true });
  if (listed.error) return Response.json({ message: listed.error.message }, { status: 400 });
  const drivers = (listed.data ?? [])
    .filter((row) => /driver|pickup/i.test(String(row.partner_role ?? "")))
    .map((row) => ({
      id: row.id,
      name: [row.first_name, row.last_name].filter(Boolean).join(" ") || "Driver",
      phone: row.phone || "",
    }));
  return Response.json({ drivers });
}
