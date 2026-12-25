import { randomBytes, randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { sendPartnerMail } from "@/lib/partner/mail";
import { fromServiceRow, type ServiceRequest } from "@/lib/requests/store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { parseReport, parseResources, reportReady, type SkillsReport, type SkillsResource, type SkillsStatus } from "./catalog";

export type SkillsRequestInput = {
  profession: string;
  experienceCountry: string;
  experienceYears: string;
  goal: string;
  skill: string;
  method: string;
  schedule: string;
  duration: string;
  qualification: string;
};

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `SKL-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createSkillsRequest(user: { id: string; email: string; name: string }, input: SkillsRequestInput) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const id = randomUUID();
  const ref = reference();
  const summary = `${input.skill} · ${input.profession} · ${ref}`;
  const { error } = await supabase.from("service_requests").insert({
    id,
    user_id: user.id,
    email: user.email.toLowerCase(),
    full_name: user.name.slice(0, 160),
    kind: "skills",
    title: "Skills Development & Learn a New Skill",
    summary: summary.slice(0, 500),
    status: "submitted",
    details: { ...input, reference: ref },
  });
  if (error) return { ok: false as const, message: error.message };
  await notifyAdmins({ kind: "skills", title: `Skills Development request ${ref}`, body: summary, href: "/admin/skills", requestId: id });
  const notice = `Your Skills Development Request ${ref} has been received. Our team will prepare a personalised learning plan.`;
  await supabase.from("account_notices").insert({ account_id: user.id, channel: "in_app", subject: "Skills Development request received", body: notice });
  await sendPartnerMail(user.email, "Skills Development request received", `${notice} Reference ${ref}.`);
  return { ok: true as const, id, reference: ref };
}

export async function listOwnSkillsRequests(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as ServiceRequest[];
  const { data } = await supabase.from("service_requests").select("*, request_messages(id, author_role, author_name, body, created_at)").eq("user_id", userId).eq("kind", "skills").order("created_at", { ascending: false });
  return (data ?? []).map((row) => fromServiceRow(row as Parameters<typeof fromServiceRow>[0]));
}

export async function listAdminSkillsRequests() {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return [] as ServiceRequest[];
  const { data } = await supabase.from("service_requests").select("*, request_messages(id, author_role, author_name, body, created_at)").eq("kind", "skills").order("created_at", { ascending: false });
  return (data ?? []).map((row) => fromServiceRow(row as Parameters<typeof fromServiceRow>[0]));
}

async function loadSkillsRequest(id: string) {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return null;
  const { data } = await supabase.from("service_requests").select("*").eq("id", id).eq("kind", "skills").maybeSingle();
  return data ? fromServiceRow(data as Parameters<typeof fromServiceRow>[0]) : null;
}

export async function updateSkillsStatus(id: string, status: SkillsStatus) {
  const current = await loadSkillsRequest(id);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The request could not be updated." };
  const patch = status === "completed" ? { status, closed_at: new Date().toISOString() } : { status, closed_at: null };
  const { error } = await supabase.from("service_requests").update(patch).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function saveSkillsResources(id: string, resources: SkillsResource[]) {
  const current = await loadSkillsRequest(id);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The links could not be saved." };
  const { error } = await supabase.from("service_requests").update({ details: { ...current.details, resources: JSON.stringify(resources) } }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function publishSkillsReport(id: string, report: SkillsReport) {
  if (!reportReady(report)) return { ok: false as const, message: "Complete the career assessment, skill overview, roadmap, opportunities, outlook, and advice before notifying the member." };
  const current = await loadSkillsRequest(id);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The report could not be saved." };
  const { error } = await supabase.from("service_requests").update({
    details: { ...current.details, report: JSON.stringify(report) },
    status: "recommendation_ready",
    replied_at: new Date().toISOString(),
    closed_at: null,
  }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  const ref = current.details.reference || current.id;
  const notice = `Your personalised Skills Development Report for ${ref} is ready. Open My Skills Development Requests to read, download, or print it.`;
  if (current.userId) {
    await supabase.from("account_notices").insert({ account_id: current.userId, channel: "in_app", subject: "Skills Development Report ready", body: notice });
  }
  if (current.email) await sendPartnerMail(current.email, "Your Skills Development Report is ready", notice);
  return { ok: true as const };
}

export function skillsReportOf(request: ServiceRequest) {
  return parseReport(request.details.report);
}

export function skillsResourcesOf(request: ServiceRequest) {
  return parseResources(request.details.resources);
}
