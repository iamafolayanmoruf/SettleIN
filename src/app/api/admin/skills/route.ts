import { requirePermission } from "@/lib/admin/permissions";
import { adminToken } from "@/lib/pickup/admin-auth";
import { sendPartnerMail } from "@/lib/partner/mail";
import { emptyReport, skillsStatuses, type SkillsReport, type SkillsResource } from "@/lib/skills/catalog";
import { listAdminSkillsRequests, publishSkillsReport, saveSkillsResources, updateSkillsStatus } from "@/lib/skills/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const requests = await listAdminSkillsRequests();
  return Response.json({ requests });
}

function cleanReport(value: unknown): SkillsReport {
  const input = value && typeof value === "object" ? value as Partial<SkillsReport> : {};
  const text = (item: unknown) => typeof item === "string" ? item.trim().slice(0, 4000) : "";
  const providers = Array.isArray(input.providers) ? input.providers.slice(0, 8).map((item) => ({
    name: text(item?.name).slice(0, 160),
    course: text(item?.course).slice(0, 160),
    duration: text(item?.duration).slice(0, 80),
    method: text(item?.method).slice(0, 80),
    qualification: text(item?.qualification).slice(0, 120),
  })).filter((item) => item.name || item.course) : [];
  return {
    ...emptyReport,
    careerAssessment: text(input.careerAssessment),
    skillOverview: text(input.skillOverview),
    roadmap: text(input.roadmap),
    providers: providers.length ? providers : emptyReport.providers,
    courseFee: text(input.courseFee).slice(0, 80),
    examinationFee: text(input.examinationFee).slice(0, 80),
    certificationFee: text(input.certificationFee).slice(0, 80),
    registrationFee: text(input.registrationFee).slice(0, 80),
    studyMaterials: text(input.studyMaterials).slice(0, 80),
    equipment: text(input.equipment).slice(0, 80),
    totalCost: text(input.totalCost).slice(0, 80),
    funding: text(input.funding),
    opportunities: text(input.opportunities),
    salaryEntry: text(input.salaryEntry).slice(0, 80),
    salaryMid: text(input.salaryMid).slice(0, 80),
    salarySenior: text(input.salarySenior).slice(0, 80),
    outlook: text(input.outlook),
    advice: text(input.advice),
    recommendations: text(input.recommendations),
  };
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string; status?: string; reply?: string; report?: unknown; resources?: unknown } | null;
  const id = body?.id?.trim() ?? "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  if (body?.action === "status") {
    const status = skillsStatuses.find((item) => item.value === body.status)?.value;
    if (!status) return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await updateSkillsStatus(id, status);
    if (!updated.ok) return Response.json({ message: updated.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated." });
  }
  if (body?.action === "resources") {
    const resources = Array.isArray(body.resources) ? body.resources.slice(0, 12).map((item) => {
      const row = item as Partial<SkillsResource>;
      return { label: typeof row.label === "string" ? row.label.trim().slice(0, 120) : "", url: typeof row.url === "string" ? row.url.trim().slice(0, 500) : "" };
    }).filter((item) => item.label && /^https?:\/\//i.test(item.url)) : [];
    const saved = await saveSkillsResources(id, resources);
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Links saved." });
  }
  if (body?.action === "report") {
    const saved = await publishSkillsReport(id, cleanReport(body.report));
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Report saved. The member has been notified." });
  }
  if (body?.action === "reply") {
    const reply = typeof body.reply === "string" ? body.reply.trim().slice(0, 2000) : "";
    if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
    const supabase = await createSupabaseServer();
    if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
    const token = adminToken();
    if (token) await supabase.rpc("remember_admin_token", { token });
    const replied = await supabase.rpc("send_request_message", { request_id: id, message: reply, token, author_name: gate.access.email || "SettlingIN" });
    if (replied.error) return Response.json({ message: replied.error.message }, { status: 400 });
    const email = typeof replied.data === "string" ? replied.data : "";
    if (email) await sendPartnerMail(email, "SettlingIN replied to your Skills Development request", reply);
    return Response.json({ ok: true, message: "Reply sent." });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
