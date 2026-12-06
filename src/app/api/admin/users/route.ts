import { clientIp, writeAudit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/permissions";
import { passwordResetRedirect } from "@/lib/auth/public-url";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requirePermission("users");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { action?: string; userId?: string; email?: string } | null;
  const action = body?.action;
  const userId = body?.userId ?? "";
  const email = body?.email?.trim().toLowerCase() ?? "";
  const ip = clientIp(request);
  if (!userId || !email || !action) return Response.json({ message: "Choose an account and an action." }, { status: 400 });
  const admin = createServiceClient();
  if (!admin) {
    await writeAudit({ admin: "super-admin", action, target: email, ip, status: "blocked" });
    return Response.json({ message: "The Supabase service role is not configured, so this account was not changed." }, { status: 503 });
  }
  if (action === "suspend" || action === "activate") {
    const status = action === "suspend" ? "suspended" : "active";
    const { error } = await admin.from("profiles").update({ account_status: status }).eq("id", userId);
    await writeAudit({ admin: "super-admin", action, target: email, ip, status: error ? "blocked" : "ok" });
    if (error) return Response.json({ message: "The account status could not be saved." }, { status: 500 });
    return Response.json({ message: status === "suspended" ? "Account suspended." : "Account activated." });
  }
  if (action === "reset-password") {
    const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
    await writeAudit({ admin: "super-admin", action, target: email, ip, status: error ? "blocked" : "ok" });
    if (error) return Response.json({ message: "The reset email could not be sent." }, { status: 500 });
    return Response.json({ message: "A password reset email was requested. The link is not shown here." });
  }
  if (action === "delete") {
    const { error } = await admin.auth.admin.deleteUser(userId);
    await writeAudit({ admin: "super-admin", action: "delete-user", target: email, ip, status: error ? "blocked" : "ok" });
    if (error) return Response.json({ message: "The account could not be deleted." }, { status: 500 });
    return Response.json({ message: "Account deleted." });
  }
  await writeAudit({ admin: "super-admin", action, target: email, ip, status: "blocked" });
  return Response.json({ message: "That action is not available." }, { status: 400 });
}
