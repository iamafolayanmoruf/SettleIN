import { isPlatformAdminEmail } from "@/lib/admin/access";
import { grantsFor, permissions, roles, type AdminAccess } from "@/lib/admin/rbac";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export { canPath, canSection, grantsFor, permissions, roles, type AdminAccess, type Permission } from "@/lib/admin/rbac";

export async function adminAccess(): Promise<AdminAccess> {
  const allowedIn = await isAdmin();
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const email = user?.email?.trim().toLowerCase() ?? "";
  if (!allowedIn) return { admin: false, email, role: "", roleLabel: "", super: false, permissions: [] };
  if (!email || isPlatformAdminEmail(email)) {
    return { admin: true, email, role: "super", roleLabel: "Super Admin", super: true, permissions: [...permissions] };
  }
  const { data } = await supabase!.from("admin_staff").select("role, status").eq("email", email).maybeSingle();
  if (data?.status === "active" && grantsFor(data.role).length) {
    const role = roles.find((item) => item.id === data.role);
    return { admin: true, email, role: data.role, roleLabel: role?.label ?? data.role, super: data.role === "super", permissions: grantsFor(data.role) };
  }
  return { admin: true, email, role: "super", roleLabel: "Super Admin", super: true, permissions: [...permissions] };
}
