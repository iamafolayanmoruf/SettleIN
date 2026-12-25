import { randomBytes, randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import {
  cvPricePence,
  cvStatusLabel,
  deliveryFileAllowed,
  fileFormat,
  refundEligible,
  sourceFileAllowed,
  type CvQuestionnaire,
  type CvRefundStatus,
  type CvRequestStatus,
} from "./catalog";

export type CvFile = {
  id: string;
  requestId: string;
  kind: "source" | "delivered";
  format: string;
  fileName: string;
  storagePath: string;
  createdAt: string;
};

export type CvPayment = {
  id: string;
  requestId: string | null;
  userId: string | null;
  email: string;
  amountPence: number;
  currency: string;
  status: string;
  method: string;
  stripeSessionId: string;
  stripePaymentIntent: string;
  transactionReference: string;
  receiptNumber: string;
  paidAt: string | null;
  refundStatus: string;
  refundAmountPence: number;
  refundedAt: string | null;
  duplicate: boolean;
  unmatched: boolean;
  reconciliationStatus: string;
  createdAt: string;
};

export type CvRefund = {
  id: string;
  requestId: string;
  paymentId: string | null;
  reason: string;
  comments: string;
  status: string;
  adminNote: string;
  createdAt: string;
};

export type CvMessage = { id: string; authorRole: string; authorName: string; body: string; createdAt: string };
export type CvDownload = { id: string; fileId: string; createdAt: string };

export type CvRequest = {
  id: string;
  reference: string;
  userId: string;
  email: string;
  fullName: string;
  option: "existing_cv" | "new_cv";
  jobTitle: string;
  industry: string;
  jobDescription: string;
  additionalInformation: string;
  questionnaire: CvQuestionnaire;
  status: string;
  paymentStatus: string;
  assignedTo: string;
  assignedName: string;
  review: string;
  interviewSuggestions: string;
  recommendations: string;
  internalNotes: string;
  refundStatus: string;
  chargebackStatus: string;
  workStartedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  files: CvFile[];
  payments: CvPayment[];
  refunds: CvRefund[];
  messages: CvMessage[];
  downloads: CvDownload[];
};

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `CV-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function asQuestionnaire(value: unknown): CvQuestionnaire {
  const input = value && typeof value === "object" ? value as Partial<CvQuestionnaire> : {};
  return {
    roleDescription: String(input.roleDescription ?? ""),
    personalProfile: String(input.personalProfile ?? ""),
    jobs: Array.isArray(input.jobs) ? input.jobs : [],
    education: Array.isArray(input.education) ? input.education : [],
    skills: String(input.skills ?? ""),
    certifications: String(input.certifications ?? ""),
    languages: String(input.languages ?? ""),
    memberships: String(input.memberships ?? ""),
    references: String(input.references ?? ""),
  };
}

function mapFile(row: Record<string, unknown>): CvFile {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    kind: row.kind === "delivered" ? "delivered" : "source",
    format: String(row.format ?? ""),
    fileName: String(row.file_name ?? ""),
    storagePath: String(row.storage_path ?? ""),
    createdAt: String(row.created_at ?? ""),
  };
}

function mapPayment(row: Record<string, unknown>): CvPayment {
  return {
    id: String(row.id),
    requestId: row.request_id ? String(row.request_id) : null,
    userId: row.user_id ? String(row.user_id) : null,
    email: String(row.email ?? ""),
    amountPence: Number(row.amount_pence ?? 0),
    currency: String(row.currency ?? "gbp"),
    status: String(row.status ?? ""),
    method: String(row.method ?? ""),
    stripeSessionId: String(row.stripe_session_id ?? ""),
    stripePaymentIntent: String(row.stripe_payment_intent ?? ""),
    transactionReference: String(row.transaction_reference ?? ""),
    receiptNumber: String(row.receipt_number ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    refundStatus: String(row.refund_status ?? ""),
    refundAmountPence: Number(row.refund_amount_pence ?? 0),
    refundedAt: row.refunded_at ? String(row.refunded_at) : null,
    duplicate: Boolean(row.duplicate),
    unmatched: Boolean(row.unmatched),
    reconciliationStatus: String(row.reconciliation_status ?? ""),
    createdAt: String(row.created_at ?? ""),
  };
}

function mapRequest(row: Record<string, unknown>, extras?: Partial<CvRequest>): CvRequest {
  return {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    option: row.option === "new_cv" ? "new_cv" : "existing_cv",
    jobTitle: String(row.job_title ?? ""),
    industry: String(row.industry ?? ""),
    jobDescription: String(row.job_description ?? ""),
    additionalInformation: String(row.additional_information ?? ""),
    questionnaire: asQuestionnaire(row.questionnaire),
    status: String(row.status ?? ""),
    paymentStatus: String(row.payment_status ?? ""),
    assignedTo: String(row.assigned_to ?? ""),
    assignedName: String(row.assigned_name ?? ""),
    review: String(row.review ?? ""),
    interviewSuggestions: String(row.interview_suggestions ?? ""),
    recommendations: String(row.recommendations ?? ""),
    internalNotes: String(row.internal_notes ?? ""),
    refundStatus: String(row.refund_status ?? ""),
    chargebackStatus: String(row.chargeback_status ?? ""),
    workStartedAt: row.work_started_at ? String(row.work_started_at) : null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
    files: extras?.files ?? [],
    payments: extras?.payments ?? [],
    refunds: extras?.refunds ?? [],
    messages: extras?.messages ?? [],
    downloads: extras?.downloads ?? [],
  };
}

export async function writeAudit(input: {
  userId?: string | null;
  requestId?: string | null;
  paymentId?: string | null;
  transactionReference?: string;
  eventType: string;
  eventSource: string;
  previousStatus?: string;
  newStatus?: string;
  adminAction?: string;
  ipAddress?: string;
}) {
  const supabase = await db();
  if (!supabase) return;
  await supabase.from("cv_audit_logs").insert({
    user_id: input.userId ?? null,
    request_id: input.requestId ?? null,
    payment_id: input.paymentId ?? null,
    transaction_reference: input.transactionReference ?? "",
    event_type: input.eventType,
    event_source: input.eventSource,
    previous_status: input.previousStatus ?? "",
    new_status: input.newStatus ?? "",
    admin_action: input.adminAction ?? "",
    ip_address: input.ipAddress ?? "",
  });
}

export async function notifyMember(userId: string, email: string, subject: string, body: string, href = "/uk-cv-assistant/requests") {
  const supabase = await db();
  if (supabase) {
    await supabase.from("account_notices").insert({ account_id: userId, channel: "in_app", subject, body, href });
  }
  if (email) await sendPartnerMail(email, subject, body);
}

async function attachDetails(rows: Record<string, unknown>[], includeInternal: boolean) {
  const supabase = await db();
  if (!supabase || rows.length === 0) return rows.map((row) => mapRequest(row));
  const ids = rows.map((row) => String(row.id));
  const [{ data: files }, { data: payments }, { data: refunds }, { data: messages }, { data: downloads }] = await Promise.all([
    supabase.from("cv_files").select("*").in("request_id", ids).order("created_at", { ascending: true }),
    supabase.from("cv_payments").select("*").in("request_id", ids).order("created_at", { ascending: false }),
    supabase.from("cv_refunds").select("*").in("request_id", ids).order("created_at", { ascending: false }),
    supabase.from("cv_messages").select("*").in("request_id", ids).order("created_at", { ascending: true }),
    supabase.from("cv_downloads").select("*").in("request_id", ids).order("created_at", { ascending: false }),
  ]);
  return rows.map((row) => {
    const id = String(row.id);
    const request = mapRequest(row, {
      files: (files ?? []).filter((item) => item.request_id === id).map((item) => mapFile(item as Record<string, unknown>)),
      payments: (payments ?? []).filter((item) => item.request_id === id).map((item) => mapPayment(item as Record<string, unknown>)),
      refunds: (refunds ?? []).filter((item) => item.request_id === id).map((item) => ({
        id: String(item.id),
        requestId: String(item.request_id),
        paymentId: item.payment_id ? String(item.payment_id) : null,
        reason: String(item.reason ?? ""),
        comments: String(item.comments ?? ""),
        status: String(item.status ?? ""),
        adminNote: String(item.admin_note ?? ""),
        createdAt: String(item.created_at ?? ""),
      })),
      messages: (messages ?? []).filter((item) => item.request_id === id).map((item) => ({
        id: String(item.id),
        authorRole: String(item.author_role ?? ""),
        authorName: String(item.author_name ?? ""),
        body: String(item.body ?? ""),
        createdAt: String(item.created_at ?? ""),
      })),
      downloads: (downloads ?? []).filter((item) => item.request_id === id).map((item) => ({
        id: String(item.id),
        fileId: String(item.file_id),
        createdAt: String(item.created_at ?? ""),
      })),
    });
    if (!includeInternal) request.internalNotes = "";
    return request;
  });
}

export async function createCvRequest(user: { id: string; email: string; name: string }, input: {
  option: "existing_cv" | "new_cv";
  jobTitle: string;
  industry: string;
  jobDescription: string;
  additionalInformation: string;
  questionnaire: CvQuestionnaire;
}) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const id = randomUUID();
  const ref = reference();
  const { error } = await supabase.from("cv_requests").insert({
    id,
    reference: ref,
    user_id: user.id,
    email: user.email.toLowerCase(),
    full_name: user.name.slice(0, 160),
    option: input.option,
    job_title: input.jobTitle,
    industry: input.industry,
    job_description: input.jobDescription,
    additional_information: input.additionalInformation,
    questionnaire: input.questionnaire,
    status: "payment_pending",
    payment_status: "payment_pending",
  });
  if (error) return { ok: false as const, message: error.message };
  await writeAudit({ userId: user.id, requestId: id, eventType: "request_created", eventSource: "system", newStatus: "payment_pending" });
  return { ok: true as const, id, reference: ref };
}

export async function saveCvFile(input: {
  requestId: string;
  userId: string;
  kind: "source" | "delivered";
  file: File;
  uploadedBy: string;
}) {
  const allowed = input.kind === "source" ? sourceFileAllowed(input.file.name, input.file.size) : deliveryFileAllowed(input.file.name, input.file.size);
  if (!allowed) return { ok: false as const, message: input.kind === "source" ? "Upload a PDF, Word, RTF, or TXT file up to 10MB." : "Upload a Word, PDF, or RTF file up to 10MB." };
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The file could not be stored." };
  const format = fileFormat(input.file.name);
  const path = `${input.userId}/${input.requestId}/${input.kind}-${randomUUID()}-${input.file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const uploaded = await supabase.storage.from("cv-documents").upload(path, input.file, { contentType: input.file.type || undefined, upsert: false });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  const { error } = await supabase.from("cv_files").insert({
    request_id: input.requestId,
    user_id: input.userId,
    kind: input.kind,
    format,
    file_name: input.file.name.slice(0, 180),
    storage_path: path,
    uploaded_by: input.uploadedBy,
  });
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function listOwnCvRequests(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as CvRequest[];
  const { data } = await supabase.from("cv_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return attachDetails((data ?? []) as Record<string, unknown>[], false);
}

export async function loadCvRequest(id: string, includeInternal = false) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("cv_requests").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const [request] = await attachDetails([data as Record<string, unknown>], includeInternal);
  return request ?? null;
}

export async function listAdminCvRequests() {
  const supabase = await db();
  if (!supabase) return [] as CvRequest[];
  const { data } = await supabase.from("cv_requests").select("*").neq("status", "payment_pending").neq("payment_status", "payment_pending").order("created_at", { ascending: false });
  return attachDetails((data ?? []) as Record<string, unknown>[], true);
}

export async function listAdminCvPayments() {
  const supabase = await db();
  if (!supabase) return { payments: [] as CvPayment[], refunds: [] as CvRefund[], events: [] as { id: string; eventType: string; result: string; createdAt: string }[], audits: [] as Record<string, unknown>[] };
  const [{ data: payments }, { data: refunds }, { data: events }, { data: audits }] = await Promise.all([
    supabase.from("cv_payments").select("*").order("created_at", { ascending: false }),
    supabase.from("cv_refunds").select("*").order("created_at", { ascending: false }),
    supabase.from("cv_webhook_events").select("*").order("created_at", { ascending: false }).limit(100),
    supabase.from("cv_audit_logs").select("*").order("created_at", { ascending: false }).limit(200),
  ]);
  return {
    payments: (payments ?? []).map((item) => mapPayment(item as Record<string, unknown>)),
    refunds: (refunds ?? []).map((item) => ({
      id: String(item.id),
      requestId: String(item.request_id),
      paymentId: item.payment_id ? String(item.payment_id) : null,
      reason: String(item.reason ?? ""),
      comments: String(item.comments ?? ""),
      status: String(item.status ?? ""),
      adminNote: String(item.admin_note ?? ""),
      createdAt: String(item.created_at ?? ""),
    })),
    events: (events ?? []).map((item) => ({ id: String(item.id), eventType: String(item.event_type), result: String(item.result ?? ""), createdAt: String(item.created_at ?? "") })),
    audits: (audits ?? []) as Record<string, unknown>[],
  };
}

export async function cancelCvRequest(userId: string, id: string) {
  const current = await loadCvRequest(id);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus === "paid") return { ok: false as const, message: "A paid request cannot be cancelled from here." };
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be cancelled." };
  const { error } = await supabase.from("cv_requests").update({ status: "cancelled", cancelled_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) return { ok: false as const, message: error.message };
  await writeAudit({ userId, requestId: id, eventType: "request_cancelled", eventSource: "system", previousStatus: current.status, newStatus: "cancelled" });
  return { ok: true as const };
}

export async function requestCvRefund(userId: string, requestId: string, reason: string, comments: string) {
  const current = await loadCvRequest(requestId);
  if (!current || current.userId !== userId) return { ok: false as const, message: "That request could not be found." };
  if (!refundEligible(current.status, current.paymentStatus)) return { ok: false as const, message: "A refund can be requested only before work on the CV has started." };
  if (current.refunds.some((item) => !["refund_declined"].includes(item.status))) return { ok: false as const, message: "A refund request is already open for this CV request." };
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The refund request could not be saved." };
  const payment = current.payments.find((item) => item.status === "paid") ?? current.payments[0];
  const { error } = await supabase.from("cv_refunds").insert({
    request_id: requestId,
    payment_id: payment?.id ?? null,
    user_id: userId,
    reason,
    comments,
    status: "refund_requested",
  });
  if (error) return { ok: false as const, message: error.message };
  await supabase.from("cv_requests").update({ refund_status: "refund_requested", updated_at: new Date().toISOString() }).eq("id", requestId);
  await notifyMember(userId, current.email, "Refund Request Received", "We've received your refund request and our team is reviewing it.");
  await notifyAdmins({ kind: "cv", title: `CV refund request ${current.reference}`, body: reason, href: "/admin/cv-payments", requestId });
  return { ok: true as const };
}

export async function signedCvFile(fileId: string, userId: string, admin: boolean) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("cv_files").select("*").eq("id", fileId).maybeSingle();
  if (!data) return null;
  if (!admin && data.user_id !== userId) return null;
  if (!admin && data.kind === "delivered") {
    const request = await loadCvRequest(String(data.request_id));
    if (!request || !["ready_for_download", "completed"].includes(request.status)) return null;
  }
  const signed = await supabase.storage.from("cv-documents").createSignedUrl(String(data.storage_path), 60 * 20);
  if (!signed.data?.signedUrl) return null;
  if (!admin) {
    await supabase.from("cv_downloads").insert({ request_id: data.request_id, file_id: fileId, user_id: userId });
  }
  return { url: signed.data.signedUrl, fileName: String(data.file_name), format: String(data.format), kind: String(data.kind) };
}

export async function updateCvStatus(id: string, status: CvRequestStatus, adminName: string) {
  const current = await loadCvRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid" && status !== "cancelled") return { ok: false as const, message: "Only paid requests can be worked on." };
  if (current.chargebackStatus === "chargeback_under_review" && !["chargeback_under_review", "completed"].includes(status)) {
    return { ok: false as const, message: "This request is frozen while the chargeback is under review." };
  }
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be updated." };
  const started = ["under_review", "cv_being_prepared", "ready_for_download", "completed"].includes(status);
  const { error } = await supabase.from("cv_requests").update({
    status,
    work_started_at: started ? current.workStartedAt ?? new Date().toISOString() : current.workStartedAt,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  const notice = status === "ready_for_download"
    ? "Good news! Your UK CV has been completed and is ready to download."
    : `Your UK CV request ${current.reference} is now ${cvStatusLabel(status)}.`;
  await notifyMember(current.userId, current.email, status === "ready_for_download" ? "Your UK CV is ready" : "UK CV request update", notice, `/uk-cv-assistant/requests/${id}`);
  await writeAudit({ userId: current.userId, requestId: id, eventType: "status_changed", eventSource: "system", previousStatus: current.status, newStatus: status, adminAction: adminName });
  return { ok: true as const };
}

export async function saveCvAdminFields(id: string, patch: { assignedTo?: string; assignedName?: string; review?: string; interviewSuggestions?: string; recommendations?: string; internalNotes?: string }) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be updated." };
  const { error } = await supabase.from("cv_requests").update({
    assigned_to: patch.assignedTo,
    assigned_name: patch.assignedName,
    review: patch.review,
    interview_suggestions: patch.interviewSuggestions,
    recommendations: patch.recommendations,
    internal_notes: patch.internalNotes,
    updated_at: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  return { ok: true as const };
}

export async function replyToCvRequest(id: string, adminName: string, body: string) {
  const current = await loadCvRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The reply could not be saved." };
  const { error } = await supabase.from("cv_messages").insert({ request_id: id, author_role: "admin", author_name: adminName, body });
  if (error) return { ok: false as const, message: error.message };
  await notifyMember(current.userId, current.email, "SettlingIN replied to your UK CV request", body, `/uk-cv-assistant/requests/${id}`);
  return { ok: true as const };
}

export async function sendCvToUser(id: string, adminName: string) {
  const current = await loadCvRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (!current.files.some((item) => item.kind === "delivered")) return { ok: false as const, message: "Upload the finished CV before sending it." };
  return updateCvStatus(id, "ready_for_download", adminName);
}

export async function decideCvRefund(id: string, status: CvRefundStatus, note: string, adminName: string) {
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The refund could not be updated." };
  const { data } = await supabase.from("cv_refunds").select("*").eq("id", id).maybeSingle();
  if (!data) return { ok: false as const, message: "That refund request could not be found." };
  const request = await loadCvRequest(String(data.request_id), true);
  if (!request) return { ok: false as const, message: "That CV request could not be found." };
  const { error } = await supabase.from("cv_refunds").update({ status, admin_note: note, decided_by: adminName, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  await supabase.from("cv_requests").update({ refund_status: status, updated_at: new Date().toISOString() }).eq("id", request.id);
  if (data.payment_id) await supabase.from("cv_payments").update({ refund_status: status, updated_at: new Date().toISOString() }).eq("id", data.payment_id);
  const notice = status === "refund_approved" || status === "refund_processed"
    ? "Your refund request has been approved. Your refund will be processed back to your original payment method."
    : status === "refund_declined"
      ? "Your refund request has been reviewed but could not be approved. Please refer to our Refund Policy or contact support if you need further assistance."
      : "Your refund request is under review.";
  await notifyMember(request.userId, request.email, status === "refund_declined" ? "Refund Declined" : status === "refund_approved" || status === "refund_processed" ? "Refund Approved" : "Refund update", notice);
  await writeAudit({ userId: request.userId, requestId: request.id, paymentId: data.payment_id, eventType: "refund_updated", eventSource: "system", previousStatus: String(data.status), newStatus: status, adminAction: adminName });
  return { ok: true as const, paymentId: data.payment_id ? String(data.payment_id) : "", request };
}

export { cvPricePence };
