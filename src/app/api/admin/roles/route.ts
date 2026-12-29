import { isPlatformAdminEmail } from "@/lib/admin/access";
import { clientDevice, clientIp, writeAudit } from "@/lib/admin/audit";
import { cleanPermissions } from "@/lib/admin/rbac";
import { deleteRole, duplicateRole, listRoles, roleById, saveRole } from "@/lib/admin/roles-store";
import { adminAccess } from "@/lib/admin/permissions";
import { passwordResetRedirect } from "@/lib/auth/public-url";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function records() {
  return createServiceClient() ?? (await createSupabaseServer());
}

async function staffRows() {
  const client = await records();
  if (!client) return [];
  const { data } = await client.from("admin_staff").select("email, full_name, role, title, department, phone, status, permissions, created_at").order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    email: String(row.email),
    fullName: String(row.full_name ?? ""),
    role: String(row.role ?? ""),
    title: String(row.title ?? ""),
    department: String(row.department ?? ""),
    phone: String(row.phone ?? ""),
    status: String(row.status ?? ""),
    permissions: Array.isArray(row.permissions) ? cleanPermissions(row.permissions) : null,
    createdAt: String(row.created_at ?? ""),
  }));
}

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  if (!access.super) return NextResponse.json({ message: "Access Denied – You do not have permission to access this page." }, { status: 403 });
  const [roles, staff] = await Promise.all([listRoles(), staffRows()]);
  return NextResponse.json({
    roles: roles.map((role) => ({ ...role, assigned: staff.filter((item) => item.role === role.id && item.status === "active").length })),
    staff,
  });
}

export async function POST(request: Request) {
  const access = await adminAccess();
  if (!access.admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  if (!access.super) return NextResponse.json({ message: "Only the Super Admin can manage roles and administrators." }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action ?? "");
  const ip = clientIp(request);
  const device = clientDevice(request);
  const actor = access.email || "super-admin";

  if (action === "save-role") {
    const saved = await saveRole({
      id: typeof body?.id === "string" ? body.id : undefined,
      label: String(body?.label ?? ""),
      description: String(body?.description ?? ""),
      permissions: body?.permissions,
    });
    await writeAudit({ admin: actor, role: access.roleLabel, action: body?.id ? "Admin Role Updated" : "Admin Role Created", target: String(body?.label ?? body?.id ?? ""), ip, device, status: saved.error ? "blocked" : "ok" });
    if (saved.error) return NextResponse.json({ message: saved.error }, { status: 400 });
    return NextResponse.json({ message: "Role saved.", role: saved.role });
  }

  if (action === "duplicate-role") {
    const saved = await duplicateRole(String(body?.id ?? ""));
    await writeAudit({ admin: actor, role: access.roleLabel, action: "Admin Role Duplicated", target: String(body?.id ?? ""), ip, device, status: saved.error ? "blocked" : "ok" });
    if (saved.error) return NextResponse.json({ message: saved.error }, { status: 400 });
    return NextResponse.json({ message: "Role duplicated.", role: saved.role });
  }

  if (action === "delete-role") {
    const message = await deleteRole(String(body?.id ?? ""));
    await writeAudit({ admin: actor, role: access.roleLabel, action: "Admin Role Deleted", target: String(body?.id ?? ""), ip, device, status: message ? "blocked" : "ok" });
    if (message) return NextResponse.json({ message }, { status: 400 });
    return NextResponse.json({ message: "Custom role deleted." });
  }

  const client = await records();
  if (!client) return NextResponse.json({ message: "Sign in with the owner account, then save the administrator again." }, { status: 401 });

  if (action === "save-admin") {
    const email = String(body?.email ?? "").trim().toLowerCase();
    const roleId = String(body?.role ?? "");
    const role = await roleById(roleId);
    if (!email.includes("@")) return NextResponse.json({ message: "Enter the administrator's email address." }, { status: 400 });
    if (!role) return NextResponse.json({ message: "Choose a role." }, { status: 400 });
    if (isPlatformAdminEmail(email) && role.id !== "super") return NextResponse.json({ message: "The owner account stays Super Admin." }, { status: 400 });
    if (email === access.email && role.id !== "super" && !isPlatformAdminEmail(email)) return NextResponse.json({ message: "You cannot change your own admin role." }, { status: 400 });
    const permissions = role.id === "super" ? null : cleanPermissions(body?.permissions ?? role.permissions);
    const { error } = await client.from("admin_staff").upsert({
      email,
      full_name: String(body?.fullName ?? "").slice(0, 80),
      role: role.id,
      title: String(body?.title ?? "").slice(0, 80),
      department: String(body?.department ?? "").slice(0, 80),
      phone: String(body?.phone ?? "").slice(0, 40),
      status: "active",
      permissions,
    });
    await writeAudit({ admin: actor, role: access.roleLabel, action: "Administrator Saved", target: email, ip, device, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The administrator could not be saved." }, { status: 500 });
    return NextResponse.json({ message: "Administrator saved." });
  }

  if (action === "admin-status") {
    const email = String(body?.email ?? "").trim().toLowerCase();
    const status = String(body?.status ?? "");
    if (isPlatformAdminEmail(email)) return NextResponse.json({ message: "The owner account stays Super Admin." }, { status: 400 });
    if (email === access.email) return NextResponse.json({ message: "You cannot change your own admin account." }, { status: 400 });
    if (status === "deleted") {
      const { error } = await client.from("admin_staff").delete().eq("email", email);
      await writeAudit({ admin: actor, role: access.roleLabel, action: "Administrator Removed", target: email, ip, device, status: error ? "blocked" : "ok" });
      if (error) return NextResponse.json({ message: "The administrator could not be removed." }, { status: 500 });
      return NextResponse.json({ message: "Administrator removed." });
    }
    const { error } = await client.from("admin_staff").update({ status }).eq("email", email);
    await writeAudit({ admin: actor, role: access.roleLabel, action: status === "active" ? "Administrator Reactivated" : "Administrator Suspended", target: email, ip, device, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The administrator could not be updated." }, { status: 500 });
    return NextResponse.json({ message: status === "active" ? "Administrator reactivated." : "Administrator suspended." });
  }

  if (action === "reset-admin") {
    const email = String(body?.email ?? "").trim().toLowerCase();
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
    await writeAudit({ admin: actor, role: access.roleLabel, action: "Administrator Password Reset", target: email, ip, device, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The reset email could not be sent." }, { status: 500 });
    return NextResponse.json({ message: "Password reset email requested." });
  }

  if (action === "end-sessions") {
    const email = String(body?.email ?? "").trim().toLowerCase();
    if (isPlatformAdminEmail(email)) return NextResponse.json({ message: "The owner session stays open." }, { status: 400 });
    const service = createServiceClient();
    if (!service) return NextResponse.json({ message: "Ending sessions needs the service role on the server." }, { status: 503 });
    const listed = await service.auth.admin.listUsers({ page: 1, perPage: 200 });
    const user = listed.data.users.find((item) => item.email?.toLowerCase() === email);
    if (user) await service.auth.admin.signOut(user.id, "global");
    const { error } = await service.from("admin_staff").update({ sessions_ended_at: new Date().toISOString() }).eq("email", email);
    await writeAudit({ admin: actor, role: access.roleLabel, action: "Administrator Sessions Ended", target: email, ip, device, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The sessions could not be ended." }, { status: 500 });
    return NextResponse.json({ message: "Administrator sessions ended." });
  }

  return NextResponse.json({ message: "That action is not available." }, { status: 400 });
}
