import { notFound } from "next/navigation";
import { AdminSection } from "@/components/admin/sections";
import { readAudit } from "@/lib/admin/audit";
import { adminAccess, canSection } from "@/lib/admin/permissions";
import { readSettings } from "@/lib/admin/settings";
import { loadSnapshot } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

const sections = new Set(["users", "partners", "verification", "bookings", "jobs", "driving", "assistance", "support-team", "guides", "assistant", "messages", "notifications", "reviews", "payments", "analytics", "reports", "support", "settings", "roles", "audit", "profile", "search"]);

export default async function AdminSectionPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ q?: string }> }) {
  const { section } = await params;
  if (!sections.has(section)) notFound();
  const access = await adminAccess();
  if (!canSection(section, access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const query = (await searchParams).q ?? "";
  const [snapshot, audit, settings] = await Promise.all([loadSnapshot(), readAudit(), readSettings()]);
  return <AdminSection section={section} snapshot={snapshot} audit={audit} settings={settings} query={query} superAdmin={access.super} />;
}
