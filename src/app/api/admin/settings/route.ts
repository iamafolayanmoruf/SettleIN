import { clientIp, writeAudit } from "@/lib/admin/audit";
import { readSettings, writeSettings, type AdminSettings } from "@/lib/admin/settings";
import { isAdmin } from "@/lib/pickup/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await isAdmin())) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Partial<AdminSettings> | null;
  const current = await readSettings();
  const next: AdminSettings = {
    platformName: typeof body?.platformName === "string" && body.platformName.trim() ? body.platformName.trim().slice(0, 60) : current.platformName,
    maintenance: body?.maintenance === true,
    commissionPercent: Number.isFinite(body?.commissionPercent) ? Math.min(50, Math.max(0, Number(body?.commissionPercent))) : current.commissionPercent,
    partnerApprovalRequired: body?.partnerApprovalRequired !== false,
    aiEnabled: body?.aiEnabled !== false,
  };
  await writeSettings(next);
  await writeAudit({ admin: "super-admin", action: "update-settings", target: next.platformName, ip: clientIp(request), status: "ok" });
  return Response.json({ message: "Settings saved.", settings: next });
}
