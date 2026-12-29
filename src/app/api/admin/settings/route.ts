import { clientIp, writeAudit } from "@/lib/admin/audit";
import { readSettings, writeSettings, type AdminSettings } from "@/lib/admin/settings";
import { requirePermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requirePermission(["settings.edit", "settings"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as Partial<AdminSettings> | null;
  const current = await readSettings();
  const next: AdminSettings = {
    platformName: typeof body?.platformName === "string" && body.platformName.trim() ? body.platformName.trim().slice(0, 60) : current.platformName,
    maintenance: body?.maintenance === true,
    commissionPercent: Number.isFinite(body?.commissionPercent) ? Math.min(50, Math.max(0, Number(body?.commissionPercent))) : current.commissionPercent,
    partnerApprovalRequired: body?.partnerApprovalRequired !== false,
    aiEnabled: body?.aiEnabled !== false,
    contactEmail: typeof body?.contactEmail === "string" ? body.contactEmail.trim().slice(0, 120) : current.contactEmail,
    banner: typeof body?.banner === "string" ? body.banner.trim().slice(0, 240) : current.banner,
    referralEnabled: body?.referralEnabled === true,
    socials: typeof body?.socials === "string" ? body.socials.trim().slice(0, 500) : current.socials,
    termsNote: typeof body?.termsNote === "string" ? body.termsNote.trim().slice(0, 2000) : current.termsNote,
  };
  await writeSettings(next);
  await writeAudit({ admin: "super-admin", action: "update-settings", target: next.platformName, ip: clientIp(request), status: "ok" });
  return Response.json({ message: "Settings saved.", settings: next });
}
