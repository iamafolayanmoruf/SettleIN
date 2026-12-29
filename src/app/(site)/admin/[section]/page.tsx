import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { AdminSection } from "@/components/admin/sections";
import { adminAccess, canSection } from "@/lib/admin/permissions";
import { defaultSettings, readSettings } from "@/lib/admin/settings";
import { blankSnapshot, loadSnapshot } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

const sections = new Set(["users", "partners", "verification", "bookings", "jobs", "driving", "assistance", "removals", "translation", "citizenship", "cleaning", "remote-software", "remote-it-support", "sponsorship-update", "career-transition", "skills", "cv", "cv-payments", "support-team", "guides", "assistant", "messages", "notifications", "reviews", "payments", "analytics", "reports", "support", "settings", "roles", "audit", "profile", "search"]);

export default async function AdminSectionPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ q?: string }> }) {
  const { section } = await params;
  if (!sections.has(section)) notFound();
  if (section === "bookings") redirect("/admin/accommodation");
  const access = await adminAccess();
  if (!canSection(section, access.permissions) || (section === "roles" && !access.super)) return <AccessDenied />;
  const query = (await searchParams).q ?? "";
  const needsSnapshot = section === "partners" || section === "guides" || section === "assistant" || section === "payments" || section === "analytics" || section === "search";
  const needsSettings = section === "assistant" || section === "payments" || section === "settings";
  const [snapshot, settings] = await Promise.all([
    needsSnapshot ? loadSnapshot() : Promise.resolve(blankSnapshot),
    needsSettings ? readSettings() : Promise.resolve(defaultSettings),
  ]);
  return <AdminSection section={section} snapshot={snapshot} settings={settings} query={query} superAdmin={access.super} />;
}
