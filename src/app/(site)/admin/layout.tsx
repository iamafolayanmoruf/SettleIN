import type { Metadata } from "next";
import { AdminGate, AdminShell } from "@/components/admin/shell";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { readSettings } from "@/lib/admin/settings";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) return <AdminGate />;
  const settings = await readSettings();
  return <AdminShell name={settings.platformName}>{children}</AdminShell>;
}
