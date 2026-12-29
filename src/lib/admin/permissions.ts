import { isPlatformAdminEmail } from "@/lib/admin/access";
import { builtInRoles, cleanPermissions, expandPermissions, grantsFor, hasPermission, permissions, roleTitle, type AdminAccess, type Permission } from "@/lib/admin/rbac";
import { roleById } from "@/lib/admin/roles-store";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export { canPath, canSection, grantsFor, hasPermission, permissionLabels, permissions, roles, type AdminAccess, type Permission } from "@/lib/admin/rbac";

const none: AdminAccess = { admin: false, email: "", role: "", roleLabel: "", super: false, permissions: [] };

function superAccess(email: string): AdminAccess {
  return { admin: true, email, role: "super", roleLabel: "Super Admin", super: true, permissions: [...permissions] };
}

export async function adminAccess(): Promise<AdminAccess> {
  const allowedIn = await isAdmin();
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!allowedIn) return { ...none, email };
  if (isPlatformAdminEmail(email)) return superAccess(email);
  const reader = createServiceClient() ?? supabase;
  const { data } = email && reader ? await reader.from("admin_staff").select("role, status, permissions, sessions_ended_at, full_name").eq("email", email).maybeSingle() : { data: null };
  if (data?.status === "active") {
    if (data.role === "super") return superAccess(email);
    if (data.sessions_ended_at && user?.last_sign_in_at && new Date(user.last_sign_in_at).getTime() < new Date(data.sessions_ended_at).getTime()) {
      return { ...none, email };
    }
    const role = (await roleById(data.role)) ?? builtInRoles.find((item) => item.id === data.role) ?? null;
    const override = Array.isArray(data.permissions) ? cleanPermissions(data.permissions) : null;
    const granted = expandPermissions(override ?? role?.permissions ?? grantsFor(data.role));
    return {
      admin: true,
      email,
      role: data.role,
      roleLabel: role?.label ?? roleTitle(data.role),
      super: false,
      permissions: granted,
    };
  }
  if (data) return { ...none, email };
  if (!email) return superAccess("");
  return superAccess(email);
}

export async function requirePermission(permission: Permission | Permission[] | string | string[]) {
  const access = await adminAccess();
  const needed = Array.isArray(permission) ? permission : [permission];
  if (!access.admin) return { access, error: { message: "The admin session has expired.", status: 401 as const } };
  if (access.super) return { access, error: null };
  if (!hasPermission(access.permissions, needed)) return { access, error: { message: "Your role cannot do that.", status: 403 as const } };
  return { access, error: null };
}
