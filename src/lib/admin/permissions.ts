import { isPlatformAdminEmail } from "@/lib/admin/access";
import { grantsFor, permissions, roles, type AdminAccess, type Permission } from "@/lib/admin/rbac";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export { canPath, canSection, grantsFor, permissionLabels, permissions, roles, type AdminAccess, type Permission } from "@/lib/admin/rbac";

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
  const { data } = email && supabase ? await supabase.from("admin_staff").select("role, status").eq("email", email).maybeSingle() : { data: null };
  if (data?.status === "active") {
    const granted = grantsFor(data.role);
    if (!granted.length) return { ...none, email };
    const role = roles.find((item) => item.id === data.role);
    return { admin: true, email, role: data.role, roleLabel: role?.label ?? data.role, super: data.role === "super", permissions: granted };
  }
  if (data) return { ...none, email };
  if (!email) return superAccess("");
  return superAccess(email);
}

export async function requirePermission(permission: Permission | Permission[]) {
  const access = await adminAccess();
  const needed = Array.isArray(permission) ? permission : [permission];
  if (!access.admin) return { access, error: { message: "The admin session has expired.", status: 401 as const } };
  if (!needed.some((item) => access.permissions.includes(item))) return { access, error: { message: "Your role cannot do that.", status: 403 as const } };
  return { access, error: null };
}
