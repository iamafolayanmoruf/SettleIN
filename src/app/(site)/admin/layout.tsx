import type { Metadata } from "next";
import { AdminGate, AdminShell } from "@/components/admin/shell";
import { adminAccess } from "@/lib/admin/permissions";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const access = await adminAccess();
  if (!access.admin) return <AdminGate email={access.email} />;
  const settings = await readSettings();
  return <AdminShell name={settings.platformName} permissions={access.permissions} role={access.roleLabel}>{children}</AdminShell>;
}
