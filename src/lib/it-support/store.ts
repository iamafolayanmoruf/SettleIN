import { randomBytes, randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { saveAccountNotice } from "@/lib/notifications/save";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import {
  itSupportFileAllowed,
  itSupportFileFormat,
  itSupportStatusLabel,
  safeItSupportFileName,
  type ItSupportStatus,
} from "./catalog";

export type ItSupportFile = {
  id: string;
  requestId: string;
  kind: "source" | "guide";
  format: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
};

export type ItSupportMessage = { id: string; authorRole: string; authorName: string; body: string; createdAt: string };

export type ItSupportQuote = {
  id: string;
  requestId: string;
  recommendation: string;
  description: string;
  amountPence: number;
  status: string;
  receiptNumber: string;
  paidAt: string | null;
  createdAt: string;
};

export type ItSupportRequest = {
  id: string;
  reference: string;
  userId: string;
  email: string;
  fullName: string;
  deviceType: string;
  deviceBrand: string;
  deviceModel: string;
  operatingSystem: string;
  deviceAge: string;
  supportTypes: string[];
  softwareItems: string[];
  softwareOther: string;
  trainingItems: string[];
  otherIssue: string;
  description: string;
  supportMethod: string;
  status: string;
  paymentStatus: string;
  scopeAcknowledged: boolean;
  technicianEmail: string;
  technicianName: string;
  appointmentAt: string | null;
  sessionLink: string;
  workNotes: string;
  actionsTaken: string;
  internalNotes: string;
  recommendation: string;
  receiptNumber: string;
  paymentReference: string;
  paidAt: string | null;
  rating: number | null;
  ratingComment: string;
  createdAt: string;
  updatedAt: string;
  files: ItSupportFile[];
  messages: ItSupportMessage[];
  quotes: ItSupportQuote[];
};

export type ItTechnician = { id: string; email: string; fullName: string; status: string };

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `ITS-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function strings(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function mapFile(row: Record<string, unknown>): ItSupportFile {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    kind: row.kind === "guide" ? "guide" : "source",
    format: String(row.format ?? ""),
    fileName: String(row.file_name ?? ""),
    fileSize: Number(row.file_size ?? 0),
    createdAt: String(row.created_at ?? ""),
  };
}

function mapQuote(row: Record<string, unknown>): ItSupportQuote {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    recommendation: String(row.recommendation ?? ""),
    description: String(row.description ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    status: String(row.status ?? ""),
    receiptNumber: String(row.receipt_number ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
  };
}

function mapRequest(
  row: Record<string, unknown>,
  files: ItSupportFile[],
  messages: ItSupportMessage[],
  quotes: ItSupportQuote[],
  includeInternal: boolean,
): ItSupportRequest {
  return {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    deviceType: String(row.device_type ?? ""),
    deviceBrand: String(row.device_brand ?? ""),
    deviceModel: String(row.device_model ?? ""),
    operatingSystem: String(row.operating_system ?? ""),
    deviceAge: String(row.device_age ?? ""),
    supportTypes: strings(row.support_types),
    softwareItems: strings(row.software_items),
    softwareOther: String(row.software_other ?? ""),
    trainingItems: strings(row.training_items),
    otherIssue: String(row.other_issue ?? ""),
    description: String(row.description ?? ""),
    supportMethod: String(row.support_method ?? ""),
    status: String(row.status ?? ""),
    paymentStatus: String(row.payment_status ?? ""),
    scopeAcknowledged: Boolean(row.scope_acknowledged),
    technicianEmail: String(row.technician_email ?? ""),
    technicianName: String(row.technician_name ?? ""),
    appointmentAt: row.appointment_at ? String(row.appointment_at) : null,
    sessionLink: String(row.session_link ?? ""),
    workNotes: String(row.work_notes ?? ""),
    actionsTaken: String(row.actions_taken ?? ""),
    internalNotes: includeInternal ? String(row.internal_notes ?? "") : "",
    recommendation: String(row.recommendation ?? ""),
    receiptNumber: String(row.receipt_number ?? ""),
    paymentReference: String(row.payment_reference ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    rating: row.rating == null ? null : Number(row.rating),
    ratingComment: String(row.rating_comment ?? ""),
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
    files,
    messages,
    quotes,
  };
}

async function attach(rows: Record<string, unknown>[], includeInternal: boolean) {
  const supabase = await db();
  if (!supabase || rows.length === 0) return [] as ItSupportRequest[];
  const ids = rows.map((row) => String(row.id));
  const [files, messages, quotes] = await Promise.all([
    supabase.from("it_support_files").select("*").in("request_id", ids).order("created_at", { ascending: true }),
    supabase.from("it_support_messages").select("*").in("request_id", ids).order("created_at", { ascending: true }),
    supabase.from("it_support_quotes").select("*").in("request_id", ids).order("created_at", { ascending: true }),
  ]);
  return rows.map((row) => {
    const id = String(row.id);
    return mapRequest(
      row,
      ((files.data ?? []) as Record<string, unknown>[]).filter((item) => String(item.request_id) === id).map(mapFile),
      ((messages.data ?? []) as Record<string, unknown>[])
        .filter((item) => String(item.request_id) === id)
        .map((item) => ({
          id: String(item.id),
          authorRole: String(item.author_role ?? ""),
          authorName: String(item.author_name ?? ""),
          body: String(item.body ?? ""),
          createdAt: String(item.created_at ?? ""),
        })),
      ((quotes.data ?? []) as Record<string, unknown>[]).filter((item) => String(item.request_id) === id).map(mapQuote),
      includeInternal,
    );
  });
}

async function writeAudit(input: {
  userId?: string;
  requestId?: string;
  actorEmail?: string;
  eventType: string;
  eventSource: string;
  previousStatus?: string;
  newStatus?: string;
  detail?: string;
}) {
  const supabase = await db();
  if (!supabase) return;
  await supabase.from("it_support_audit_logs").insert({
    user_id: input.userId ?? null,
    request_id: input.requestId ?? null,
    actor_email: input.actorEmail ?? "",
    event_type: input.eventType,
    event_source: input.eventSource,
    previous_status: input.previousStatus ?? "",
    new_status: input.newStatus ?? "",
    detail: (input.detail ?? "").slice(0, 500),
  });
}

export async function notifyItMember(userId: string, email: string, subject: string, body: string, href: string) {
  const supabase = await db();
  if (supabase) await saveAccountNotice(supabase, { accountId: userId, title: subject, body, category: "System Update", href });
  if (email) await sendPartnerMail(email, subject, body);
}

export async function createItSupportRequest(user: { id: string; email: string; name: string }, input: {
  deviceType: string;
  deviceBrand: string;
  deviceModel: string;
  operatingSystem: string;
  deviceAge: string;
  supportTypes: string[];
  softwareItems: string[];
  softwareOther: string;
  trainingItems: string[];
  otherIssue: string;
  description: string;
  supportMethod: string;
}) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const id = randomUUID();
  const ref = reference();
  const { error } = await supabase.from("it_support_requests").insert({
    id,
    reference: ref,
    user_id: user.id,
    email: user.email.toLowerCase(),
    full_name: user.name.slice(0, 160),
    device_type: input.deviceType,
    device_brand: input.deviceBrand,
    device_model: input.deviceModel,
    operating_system: input.operatingSystem,
    device_age: input.deviceAge,
    support_types: input.supportTypes,
    software_items: input.softwareItems,
    software_other: input.softwareOther,
    training_items: input.trainingItems,
    other_issue: input.otherIssue,
    description: input.description,
    support_method: input.supportMethod,
    status: "awaiting_payment",
    payment_status: "awaiting_payment",
  });
  if (error) return { ok: false as const, message: error.message };
  await writeAudit({ userId: user.id, requestId: id, actorEmail: user.email, eventType: "request_created", eventSource: "member", newStatus: "awaiting_payment" });
  await notifyItMember(user.id, user.email, "Remote IT Support request saved", `Your support request ${ref} is saved and is Awaiting Payment.`, `/remote-it-support/requests/${id}`);
  return { ok: true as const, id, reference: ref };
}

export async function listOwnItSupportRequests(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as ItSupportRequest[];
  const { data } = await supabase.from("it_support_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return attach((data ?? []) as Record<string, unknown>[], false);
}

export async function loadItSupportRequest(id: string, includeInternal = false) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("it_support_requests").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const [request] = await attach([data as Record<string, unknown>], includeInternal);
  return request ?? null;
}

export async function listPaidItSupportRequests() {
  const supabase = await db();
  if (!supabase) return [] as ItSupportRequest[];
  const { data } = await supabase.from("it_support_requests").select("*").eq("payment_status", "paid").order("created_at", { ascending: false });
  return attach((data ?? []) as Record<string, unknown>[], true);
}

export async function listTechnicianJobs(email: string) {
  const supabase = await db();
  if (!supabase) return [] as ItSupportRequest[];
  const { data } = await supabase
    .from("it_support_requests")
    .select("*")
    .eq("payment_status", "paid")
    .ilike("technician_email", email)
    .order("created_at", { ascending: false });
  return attach((data ?? []) as Record<string, unknown>[], false);
}

export async function listItTechnicians() {
  const supabase = await db();
  if (!supabase) return [] as ItTechnician[];
  const { data } = await supabase.from("it_support_technicians").select("*").order("full_name", { ascending: true });
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    status: String(row.status ?? ""),
  }));
}

export async function findItTechnician(email: string) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("it_support_technicians").select("*").ilike("email", email).eq("status", "active").maybeSingle();
  if (!data) return null;
  return { id: String(data.id), email: String(data.email ?? ""), fullName: String(data.full_name ?? ""), status: String(data.status ?? "") };
}

export async function saveItTechnician(email: string, fullName: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The technician could not be saved." };
  const clean = email.trim().toLowerCase();
  if (!clean.includes("@")) return { ok: false as const, message: "Enter the technician email." };
  const { error } = await supabase.from("it_support_technicians").upsert({ email: clean, full_name: fullName.trim().slice(0, 160), status: "active" }, { onConflict: "email" });
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function acknowledgeItSupportScope(id: string, userId: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus === "paid") return { ok: true as const };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The acknowledgement could not be saved." };
  const { error } = await supabase.from("it_support_requests").update({ scope_acknowledged: true, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function createItSupportUpload(input: {
  requestId: string;
  userId: string;
  actorEmail: string;
  kind: "source" | "guide";
  fileName: string;
  fileSize: number;
  admin: boolean;
  technician: boolean;
}) {
  const request = await loadItSupportRequest(input.requestId, true);
  if (!request) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "source" && request.userId !== input.userId) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "source" && request.paymentStatus === "paid") return { ok: false as const, message: "Files can be added before payment." };
  if (input.kind === "guide" && !input.admin && !(input.technician && request.technicianEmail.toLowerCase() === input.actorEmail.toLowerCase())) {
    return { ok: false as const, message: "That request could not be found." };
  }
  if (!itSupportFileAllowed(input.fileName, input.fileSize)) return { ok: false as const, message: "Upload a JPG, PNG, PDF, DOCX, or MP4 file up to 25 MB." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The upload could not be started." };
  const path = `${request.userId}/${request.id}/${input.kind}-${randomUUID()}-${safeItSupportFileName(input.fileName)}`;
  const signed = await supabase.storage.from("it-support-files").createSignedUploadUrl(path);
  if (signed.error || !signed.data) return { ok: false as const, message: signed.error?.message || "The upload could not be started." };
  return { ok: true as const, path, token: signed.data.token, signedUrl: signed.data.signedUrl };
}

export async function recordItSupportFile(input: {
  requestId: string;
  userId: string;
  actorEmail: string;
  kind: "source" | "guide";
  path: string;
  fileName: string;
  fileSize: number;
  admin: boolean;
  technician: boolean;
}) {
  const request = await loadItSupportRequest(input.requestId, true);
  if (!request) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "source" && request.userId !== input.userId) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "guide" && !input.admin && !(input.technician && request.technicianEmail.toLowerCase() === input.actorEmail.toLowerCase())) {
    return { ok: false as const, message: "That request could not be found." };
  }
  if (!input.path.startsWith(`${request.userId}/${request.id}/${input.kind}-`)) return { ok: false as const, message: "That file could not be saved." };
  if (!itSupportFileAllowed(input.fileName, input.fileSize)) return { ok: false as const, message: "That file type or size is not allowed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The file could not be saved." };
  const folder = `${request.userId}/${request.id}`;
  const storedName = input.path.slice(folder.length + 1);
  const stored = await supabase.storage.from("it-support-files").list(folder, { limit: 100 });
  if (stored.error || !(stored.data ?? []).some((item) => item.name === storedName)) return { ok: false as const, message: "The file upload did not finish." };
  const { error } = await supabase.from("it_support_files").insert({
    request_id: request.id,
    user_id: request.userId,
    kind: input.kind,
    format: itSupportFileFormat(input.fileName),
    file_name: input.fileName.slice(0, 180),
    storage_path: input.path,
    file_size: input.fileSize,
    uploaded_by: input.actorEmail,
  });
  if (error) return { ok: false as const, message: error.message };
  if (input.kind === "guide") {
    await notifyItMember(request.userId, request.email, "Remote IT Support guide uploaded", `A guide or note was added to support request ${request.reference}.`, `/remote-it-support/requests/${request.id}`);
  }
  await writeAudit({ userId: request.userId, requestId: request.id, actorEmail: input.actorEmail, eventType: input.kind === "source" ? "source_uploaded" : "guide_uploaded", eventSource: input.kind === "source" ? "member" : "staff", detail: input.fileName });
  return { ok: true as const };
}

export async function signedItSupportFile(input: { fileId: string; userId: string; actorEmail: string; admin: boolean; technician: boolean }) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("it_support_files").select("*").eq("id", input.fileId).maybeSingle();
  if (!data) return null;
  const request = await loadItSupportRequest(String(data.request_id), true);
  if (!request) return null;
  const assigned = request.technicianEmail.toLowerCase() === input.actorEmail.toLowerCase() && request.paymentStatus === "paid";
  if (!input.admin && !(input.technician && assigned) && data.user_id !== input.userId) return null;
  if (!input.admin && !(input.technician && assigned) && data.kind === "guide" && request.paymentStatus !== "paid") return null;
  const signed = await supabase.storage.from("it-support-files").createSignedUrl(String(data.storage_path), 60 * 10);
  if (!signed.data?.signedUrl) return null;
  return { url: signed.data.signedUrl, fileName: String(data.file_name) };
}

export async function updateItSupportStatus(id: string, status: ItSupportStatus, actorEmail: string, source: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid" && status !== "awaiting_payment") return { ok: false as const, message: "Only paid requests can move forward." };
  if (current.status === status) return { ok: true as const };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The status could not be updated." };
  const { error } = await supabase.from("it_support_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  const label = itSupportStatusLabel(status);
  await notifyItMember(
    current.userId,
    current.email,
    "Remote IT Support update",
    `Your Remote IT Support request ${current.reference} is now ${label}.`,
    `/remote-it-support/requests/${id}`,
  );
  await writeAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "status_updated", eventSource: source, previousStatus: current.status, newStatus: status });
  return { ok: true as const };
}

export async function assignItTechnician(id: string, email: string, name: string, actorEmail: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Assign a technician after payment is confirmed." };
  const technician = await findItTechnician(email);
  if (!technician) return { ok: false as const, message: "Add that technician before assigning the job." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The technician could not be assigned." };
  const nextStatus = current.status === "waiting_assignment" || current.status === "paid" ? "technician_assigned" : current.status;
  const { error } = await supabase.from("it_support_requests").update({
    technician_email: technician.email.toLowerCase(),
    technician_name: name.trim() || technician.fullName || technician.email,
    status: nextStatus,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  if (nextStatus !== current.status || technician.email.toLowerCase() !== current.technicianEmail.toLowerCase()) {
    await notifyItMember(current.userId, current.email, "Technician assigned", `A technician has been assigned to your Remote IT Support request ${current.reference}.`, `/remote-it-support/requests/${id}`);
    await notifyItMember("", technician.email, "Remote IT Support job assigned", `Support request ${current.reference} has been assigned to you.`, `/remote-it-support/technician`);
  }
  await writeAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "technician_assigned", eventSource: "admin", previousStatus: current.status, newStatus: nextStatus, detail: technician.email });
  return { ok: true as const };
}

export async function saveItSupportWork(id: string, input: {
  appointmentAt?: string;
  sessionLink?: string;
  workNotes?: string;
  actionsTaken?: string;
  internalNotes?: string;
  recommendation?: string;
}, actorEmail: string, source: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Only paid requests can be updated." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be saved." };
  const patch: Record<string, string | null> = { updated_at: new Date().toISOString() };
  if (input.appointmentAt !== undefined) {
    const parsed = input.appointmentAt ? new Date(input.appointmentAt) : null;
    patch.appointment_at = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : null;
  }
  if (input.sessionLink !== undefined) patch.session_link = input.sessionLink.slice(0, 500);
  if (input.workNotes !== undefined) patch.work_notes = input.workNotes.slice(0, 8000);
  if (input.actionsTaken !== undefined) patch.actions_taken = input.actionsTaken.slice(0, 8000);
  if (input.internalNotes !== undefined) patch.internal_notes = input.internalNotes.slice(0, 4000);
  if (input.recommendation !== undefined) patch.recommendation = input.recommendation.slice(0, 4000);
  let nextStatus = current.status;
  if (input.appointmentAt && current.status === "technician_assigned") nextStatus = "appointment_scheduled";
  if (nextStatus !== current.status) patch.status = nextStatus;
  const { error } = await supabase.from("it_support_requests").update(patch).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  if (input.appointmentAt && input.appointmentAt !== (current.appointmentAt ?? "")) {
    await notifyItMember(current.userId, current.email, "Remote support appointment", `An appointment has been scheduled for your Remote IT Support request ${current.reference}.`, `/remote-it-support/requests/${id}`);
  }
  if (input.sessionLink && input.sessionLink !== current.sessionLink) {
    await notifyItMember(current.userId, current.email, "Remote support session link", `A session link is ready for your Remote IT Support request ${current.reference}.`, `/remote-it-support/requests/${id}`);
  }
  if (nextStatus !== current.status) {
    await notifyItMember(current.userId, current.email, "Remote IT Support update", `Your Remote IT Support request ${current.reference} is now ${itSupportStatusLabel(nextStatus)}.`, `/remote-it-support/requests/${id}`);
  }
  await writeAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "work_saved", eventSource: source, previousStatus: current.status, newStatus: nextStatus });
  return { ok: true as const };
}

export async function replyToItSupport(id: string, authorRole: string, authorName: string, body: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Messages open after payment is confirmed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The message could not be sent." };
  const { error } = await supabase.from("it_support_messages").insert({ request_id: id, author_role: authorRole, author_name: authorName, body });
  if (error) return { ok: false as const, message: error.message };
  if (authorRole === "member") {
    await notifyAdmins({ kind: "support", title: `Remote IT Support message ${current.reference}`, body, href: "/admin/remote-it-support", requestId: id });
    if (current.technicianEmail) await notifyItMember("", current.technicianEmail, "Remote IT Support message", body, "/remote-it-support/technician");
  } else {
    await notifyItMember(current.userId, current.email, "Remote IT Support message", body, `/remote-it-support/requests/${id}`);
  }
  return { ok: true as const };
}

export async function recommendItSupportExtra(id: string, recommendation: string, actorEmail: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Only paid requests can be reviewed." };
  const text = recommendation.trim().slice(0, 4000);
  if (text.length < 10) return { ok: false as const, message: "Describe the extra work that is needed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The recommendation could not be saved." };
  const { error } = await supabase.from("it_support_quotes").insert({
    request_id: id,
    user_id: current.userId,
    recommendation: text,
    status: "recommended",
  });
  if (error) return { ok: false as const, message: error.message };
  await supabase.from("it_support_requests").update({ recommendation: text, updated_at: new Date().toISOString() }).eq("id", id);
  await notifyAdmins({ kind: "support", title: `Extra work recommended for ${current.reference}`, body: text, href: "/admin/remote-it-support", requestId: id });
  await writeAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "extra_recommended", eventSource: "technician", detail: text.slice(0, 180) });
  return { ok: true as const };
}

export async function quoteItSupportExtra(quoteId: string, description: string, amountPence: number, actorEmail: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The quotation could not be saved." };
  const { data } = await supabase.from("it_support_quotes").select("*").eq("id", quoteId).maybeSingle();
  if (!data) return { ok: false as const, message: "That quotation could not be found." };
  if (amountPence < 1) return { ok: false as const, message: "Enter the quotation amount." };
  const text = description.trim().slice(0, 4000);
  if (text.length < 10) return { ok: false as const, message: "Describe the additional work." };
  const { error } = await supabase.from("it_support_quotes").update({
    description: text,
    amount_pence: amountPence,
    status: "quoted",
    updated_at: new Date().toISOString(),
  }).eq("id", quoteId);
  if (error) return { ok: false as const, message: error.message };
  const request = await loadItSupportRequest(String(data.request_id), true);
  if (request) {
    await notifyItMember(request.userId, request.email, "Additional Remote IT Support quotation", `A quotation is ready for support request ${request.reference}. Review it before any extra work begins.`, `/remote-it-support/requests/${request.id}`);
  }
  await writeAudit({ userId: String(data.user_id), requestId: String(data.request_id), actorEmail, eventType: "quote_sent", eventSource: "admin", detail: String(amountPence) });
  return { ok: true as const };
}

export async function acceptItSupportQuote(quoteId: string, userId: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The quotation could not be accepted." };
  const { data } = await supabase.from("it_support_quotes").select("*").eq("id", quoteId).maybeSingle();
  if (!data || String(data.user_id) !== userId) return { ok: false as const, message: "That quotation could not be found." };
  if (String(data.status) !== "quoted") return { ok: false as const, message: "This quotation is not ready to accept." };
  const { error } = await supabase.from("it_support_quotes").update({ status: "accepted", updated_at: new Date().toISOString() }).eq("id", quoteId).eq("user_id", userId);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const, requestId: String(data.request_id), amountPence: Number(data.amount_pence) };
}

export async function loadItSupportQuote(quoteId: string) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("it_support_quotes").select("*").eq("id", quoteId).maybeSingle();
  return data ? mapQuote(data as Record<string, unknown>) : null;
}

export async function rateItSupport(id: string, userId: string, rating: number, comment: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That request could not be found." };
  if (current.status !== "completed" && current.status !== "closed") return { ok: false as const, message: "Rate the service after it is completed." };
  if (rating < 1 || rating > 5) return { ok: false as const, message: "Choose a rating from 1 to 5." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The rating could not be saved." };
  const { error } = await supabase.from("it_support_requests").update({ rating, rating_comment: comment.trim().slice(0, 1000), updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function confirmItSupportComplete(id: string, userId: string) {
  const current = await loadItSupportRequest(id, true);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That request could not be found." };
  if (current.status !== "awaiting_confirmation") return { ok: false as const, message: "This request is not waiting for your confirmation." };
  return updateItSupportStatus(id, "completed", current.email, "member");
}

export async function markItSupportPaid(requestId: string, paymentReference: string) {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The support request could not be updated." };
  const current = await loadItSupportRequest(requestId, true);
  if (!current) return { ok: false as const, message: "The support request could not be found." };
  if (current.paymentStatus === "paid") return { ok: true as const };
  const receipt = `ITSR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { error } = await supabase.from("it_support_requests").update({
    status: "waiting_assignment",
    payment_status: "paid",
    receipt_number: receipt,
    payment_reference: paymentReference,
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", requestId).eq("payment_status", "awaiting_payment");
  if (error) return { ok: false as const, message: error.message };
  await notifyItMember(
    current.userId,
    current.email,
    "Payment Successful",
    "Thank you for your payment. Your Remote IT Support request has been received and will be assigned to one of our IT specialists shortly.",
    `/remote-it-support/requests/${requestId}`,
  );
  await notifyAdmins({ kind: "support", title: `Remote IT Support request ${current.reference}`, body: `${current.fullName} · ${current.deviceType}`, href: "/admin/remote-it-support", requestId });
  await writeAudit({ userId: current.userId, requestId, eventType: "payment_paid", eventSource: "webhook", previousStatus: current.status, newStatus: "waiting_assignment", detail: receipt });
  return { ok: true as const };
}

export async function markItSupportQuotePaid(quoteId: string, paymentReference: string) {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The quotation could not be updated." };
  const quote = await loadItSupportQuote(quoteId);
  if (!quote) return { ok: false as const, message: "The quotation could not be found." };
  if (quote.status === "paid") return { ok: true as const };
  if (quote.status !== "accepted") return { ok: false as const, message: "Accept the quotation before paying." };
  const receipt = `ITSQ-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { error } = await supabase.from("it_support_quotes").update({
    status: "paid",
    receipt_number: receipt,
    payment_reference: paymentReference,
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", quoteId).eq("status", "accepted");
  if (error) return { ok: false as const, message: error.message };
  const request = await loadItSupportRequest(quote.requestId, true);
  if (request) {
    await notifyItMember(request.userId, request.email, "Additional work payment received", `Payment for the extra work on ${request.reference} has been verified. The technician can continue.`, `/remote-it-support/requests/${request.id}`);
    if (request.technicianEmail) await notifyItMember("", request.technicianEmail, "Additional work approved", `The extra quotation for ${request.reference} has been paid. You can continue the agreed extra work.`, "/remote-it-support/technician");
    await notifyAdmins({ kind: "support", title: `Extra IT support payment ${request.reference}`, body: receipt, href: "/admin/remote-it-support", requestId: request.id });
  }
  return { ok: true as const };
}
