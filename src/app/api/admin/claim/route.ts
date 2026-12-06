import { isPlatformAdminEmail } from "@/lib/admin/access";
import { clientIp, writeAudit } from "@/lib/admin/audit";
import { adminAccess } from "@/lib/admin/permissions";
import { grantAdminSession } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  return NextResponse.json({ admin: access.admin });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!user?.email || !user.email_confirmed_at || !supabase) {
    return NextResponse.json({ admin: false }, { status: 403 });
  }
  if (!isPlatformAdminEmail(email)) {
    const { data } = await supabase.from("admin_staff").select("status").eq("email", email).maybeSingle();
    if (data?.status !== "active") return NextResponse.json({ admin: false }, { status: 403 });
  }
  await writeAudit({ admin: user.email, action: "admin-sign-in", target: "account", ip: clientIp(request), status: "ok" });
  return grantAdminSession(NextResponse.json({ admin: true }));
}
