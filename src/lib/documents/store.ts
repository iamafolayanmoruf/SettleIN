import { randomBytes, randomUUID } from "node:crypto";
import { notifyAdmins } from "@/lib/admin/notify";
import { saveAccountNotice } from "@/lib/notifications/save";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import {
  deliveryFileAllowed,
  documentServiceLabel,
  documentStatusLabel,
  fileFormat,
  filesReady,
  safeFileName,
  sourceFileAllowed,
  type DocumentRequestStatus,
} from "./catalog";

export type DocumentFile = {
  id: string;
  requestId: string;
  kind: "source" | "delivered";
  format: string;
  fileName: string;
  fileSize: number;
  createdAt: string;
};

export type DocumentMessage = { id: string; authorRole: string; authorName: string; body: string; createdAt: string };

export type DocumentRequest = {
  id: string;
  reference: string;
  userId: string;
  email: string;
  fullName: string;
  serviceType: string;
  serviceOther: string;
  documentType: string;
  documentTitle: string;
  originalLanguage: string;
  targetLanguage: string;
  instructions: string;
  status: string;
  paymentStatus: string;
  assignedTo: string;
  assignedName: string;
  response: string;
  internalNotes: string;
  receiptNumber: string;
  paymentReference: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  files: DocumentFile[];
  messages: DocumentMessage[];
};

async function db() {
  return createServiceClient() ?? (await createSupabaseServer());
}

function reference() {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `DOC-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

function mapFile(row: Record<string, unknown>): DocumentFile {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    kind: row.kind === "delivered" ? "delivered" : "source",
    format: String(row.format ?? ""),
    fileName: String(row.file_name ?? ""),
    fileSize: Number(row.file_size ?? 0),
    createdAt: String(row.created_at ?? ""),
  };
}

function mapRequest(row: Record<string, unknown>, files: DocumentFile[], messages: DocumentMessage[], includeInternal: boolean): DocumentRequest {
  return {
    id: String(row.id),
    reference: String(row.reference ?? ""),
    userId: String(row.user_id ?? ""),
    email: String(row.email ?? ""),
    fullName: String(row.full_name ?? ""),
    serviceType: String(row.service_type ?? ""),
    serviceOther: String(row.service_other ?? ""),
    documentType: String(row.document_type ?? ""),
    documentTitle: String(row.document_title ?? ""),
    originalLanguage: String(row.original_language ?? ""),
    targetLanguage: String(row.target_language ?? ""),
    instructions: String(row.instructions ?? ""),
    status: String(row.status ?? ""),
    paymentStatus: String(row.payment_status ?? ""),
    assignedTo: String(row.assigned_to ?? ""),
    assignedName: String(row.assigned_name ?? ""),
    response: String(row.response ?? ""),
    internalNotes: includeInternal ? String(row.internal_notes ?? "") : "",
    receiptNumber: String(row.receipt_number ?? ""),
    paymentReference: String(row.payment_reference ?? ""),
    paidAt: row.paid_at ? String(row.paid_at) : null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
    files,
    messages,
  };
}

async function attach(rows: Record<string, unknown>[], includeInternal: boolean) {
  const supabase = await db();
  if (!supabase || rows.length === 0) return rows.map((row) => mapRequest(row, [], [], includeInternal));
  const ids = rows.map((row) => String(row.id));
  const [{ data: files }, { data: messages }] = await Promise.all([
    supabase.from("document_files").select("*").in("request_id", ids).order("created_at", { ascending: true }),
    supabase.from("document_messages").select("*").in("request_id", ids).order("created_at", { ascending: true }),
  ]);
  return rows.map((row) => {
    const id = String(row.id);
    const requestFiles = (files ?? []).filter((item) => String(item.request_id) === id).map((item) => mapFile(item as Record<string, unknown>));
    const visibleFiles = includeInternal || filesReady(String(row.status)) ? requestFiles : requestFiles.filter((item) => item.kind === "source");
    const requestMessages = (messages ?? []).filter((item) => String(item.request_id) === id).map((item) => ({
      id: String(item.id),
      authorRole: String(item.author_role ?? ""),
      authorName: String(item.author_name ?? ""),
      body: String(item.body ?? ""),
      createdAt: String(item.created_at ?? ""),
    }));
    return mapRequest(row, visibleFiles, requestMessages, includeInternal);
  });
}

export async function writeDocumentAudit(input: {
  userId?: string | null;
  requestId?: string | null;
  actorEmail?: string;
  eventType: string;
  eventSource: string;
  previousStatus?: string;
  newStatus?: string;
  detail?: string;
}) {
  const supabase = await db();
  if (!supabase) return;
  await supabase.from("document_audit_logs").insert({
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

export async function notifyDocumentMember(userId: string, email: string, subject: string, body: string, href: string) {
  const supabase = await db();
  if (supabase) {
    await saveAccountNotice(supabase, { accountId: userId, title: subject, body, category: "System Update", href });
  }
  if (email) await sendPartnerMail(email, subject, body);
}

export async function createDocumentRequest(user: { id: string; email: string; name: string }, input: {
  serviceType: string;
  serviceOther: string;
  documentType: string;
  documentTitle: string;
  originalLanguage: string;
  targetLanguage: string;
  instructions: string;
}) {
  const supabase = await createSupabaseServer();
  if (!supabase) return { ok: false as const, message: "The request could not be stored." };
  const id = randomUUID();
  const ref = reference();
  const { error } = await supabase.from("document_requests").insert({
    id,
    reference: ref,
    user_id: user.id,
    email: user.email.toLowerCase(),
    full_name: user.name.slice(0, 160),
    service_type: input.serviceType,
    service_other: input.serviceOther,
    document_type: input.documentType,
    document_title: input.documentTitle,
    original_language: input.originalLanguage,
    target_language: input.targetLanguage,
    instructions: input.instructions,
    status: "payment_pending",
    payment_status: "payment_pending",
  });
  if (error) return { ok: false as const, message: error.message };
  await writeDocumentAudit({ userId: user.id, requestId: id, actorEmail: user.email, eventType: "request_created", eventSource: "member", newStatus: "payment_pending" });
  return { ok: true as const, id, reference: ref };
}

export async function listOwnDocumentRequests(userId: string) {
  const supabase = await createSupabaseServer();
  if (!supabase) return [] as DocumentRequest[];
  const { data } = await supabase.from("document_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  return attach((data ?? []) as Record<string, unknown>[], false);
}

export async function loadDocumentRequest(id: string, includeInternal = false) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("document_requests").select("*").eq("id", id).maybeSingle();
  if (!data) return null;
  const [request] = await attach([data as Record<string, unknown>], includeInternal);
  return request ?? null;
}

export async function listAdminDocumentRequests() {
  const supabase = await db();
  if (!supabase) return [] as DocumentRequest[];
  const { data } = await supabase.from("document_requests").select("*").order("created_at", { ascending: false });
  return attach((data ?? []) as Record<string, unknown>[], true);
}

export async function createDocumentUpload(input: {
  requestId: string;
  userId: string;
  kind: "source" | "delivered";
  fileName: string;
  fileSize: number;
  contentType: string;
}) {
  const request = await loadDocumentRequest(input.requestId, true);
  if (!request) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "source" && request.userId !== input.userId) return { ok: false as const, message: "That request could not be found." };
  if (input.kind === "source" && request.paymentStatus === "paid") return { ok: false as const, message: "Files can be added before payment." };
  const allowed = input.kind === "source" ? sourceFileAllowed(input.fileName, input.fileSize) : deliveryFileAllowed(input.fileName, input.fileSize);
  if (!allowed) return { ok: false as const, message: input.kind === "source" ? "Upload a PDF, Word, JPG, or PNG file up to 25 MB." : "Upload a PDF, Word, or text file up to 25 MB." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The upload could not be started." };
  const path = `${request.userId}/${request.id}/${input.kind}-${randomUUID()}-${safeFileName(input.fileName)}`;
  const signed = await supabase.storage.from("document-files").createSignedUploadUrl(path);
  if (signed.error || !signed.data) return { ok: false as const, message: signed.error?.message || "The upload could not be started." };
  return { ok: true as const, path, token: signed.data.token, signedUrl: signed.data.signedUrl, contentType: input.contentType };
}

export async function recordDocumentFile(input: {
  requestId: string;
  userId: string;
  kind: "source" | "delivered";
  path: string;
  fileName: string;
  fileSize: number;
  uploadedBy: string;
}) {
  const request = await loadDocumentRequest(input.requestId, true);
  if (!request) return { ok: false as const, message: "That request could not be found." };
  if (!input.path.startsWith(`${request.userId}/${request.id}/${input.kind}-`)) return { ok: false as const, message: "That file could not be saved." };
  const allowed = input.kind === "source" ? sourceFileAllowed(input.fileName, input.fileSize) : deliveryFileAllowed(input.fileName, input.fileSize);
  if (!allowed) return { ok: false as const, message: "That file type or size is not allowed." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The file could not be saved." };
  const folder = `${request.userId}/${request.id}`;
  const fileName = input.path.slice(folder.length + 1);
  const stored = await supabase.storage.from("document-files").list(folder, { limit: 100 });
  if (stored.error || !(stored.data ?? []).some((item) => item.name === fileName)) {
    return { ok: false as const, message: "The file upload did not finish." };
  }
  const { error } = await supabase.from("document_files").insert({
    request_id: request.id,
    user_id: request.userId,
    kind: input.kind,
    format: fileFormat(input.fileName),
    file_name: input.fileName.slice(0, 180),
    storage_path: input.path,
    file_size: input.fileSize,
    uploaded_by: input.uploadedBy,
  });
  if (error) return { ok: false as const, message: error.message };
  await writeDocumentAudit({
    userId: request.userId,
    requestId: request.id,
    actorEmail: input.uploadedBy,
    eventType: input.kind === "source" ? "source_uploaded" : "delivered_uploaded",
    eventSource: input.kind === "source" ? "member" : "admin",
    detail: input.fileName,
  });
  return { ok: true as const };
}

export async function signedDocumentFile(input: {
  fileId: string;
  userId: string;
  actorEmail: string;
  admin: boolean;
  superAdmin?: boolean;
}) {
  const supabase = await db();
  if (!supabase) return null;
  const { data } = await supabase.from("document_files").select("*").eq("id", input.fileId).maybeSingle();
  if (!data) return null;
  const request = await loadDocumentRequest(String(data.request_id), true);
  if (!request) return null;
  if (!input.admin && data.user_id !== input.userId) return null;
  if (!input.admin && data.kind === "delivered" && !filesReady(request.status)) return null;
  if (input.admin && request.assignedTo && !input.superAdmin && request.assignedTo.toLowerCase() !== input.actorEmail.toLowerCase()) return null;
  const signed = await supabase.storage.from("document-files").createSignedUrl(String(data.storage_path), 60 * 10);
  if (!signed.data?.signedUrl) return null;
  await supabase.from("document_downloads").insert({
    request_id: request.id,
    file_id: data.id,
    user_id: input.userId || null,
    actor_email: input.actorEmail,
    action: input.admin ? "admin_download" : "download",
  });
  await writeDocumentAudit({
    userId: request.userId,
    requestId: request.id,
    actorEmail: input.actorEmail,
    eventType: input.admin ? "admin_file_download" : "member_file_download",
    eventSource: input.admin ? "admin" : "member",
    detail: String(data.file_name),
  });
  return { url: signed.data.signedUrl, fileName: String(data.file_name), format: String(data.format), kind: String(data.kind) };
}

export async function saveDocumentAdminFields(id: string, input: { assignedTo?: string; assignedName?: string; response?: string; internalNotes?: string }, actorEmail: string) {
  const current = await loadDocumentRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be saved." };
  const patch: Record<string, string> = { updated_at: new Date().toISOString() };
  if (input.assignedTo !== undefined) patch.assigned_to = input.assignedTo;
  if (input.assignedName !== undefined) patch.assigned_name = input.assignedName;
  if (input.response !== undefined) patch.response = input.response;
  if (input.internalNotes !== undefined) patch.internal_notes = input.internalNotes;
  const { error } = await supabase.from("document_requests").update(patch).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  if (input.assignedTo && input.assignedTo !== current.assignedTo && current.paymentStatus === "paid") {
    await supabase.from("document_requests").update({ status: current.status === "paid" ? "assigned" : current.status, updated_at: new Date().toISOString() }).eq("id", id);
    await notifyDocumentMember(current.userId, current.email, "Document request assigned", `Your Document Translation request ${current.reference} has been assigned.`, `/document-translation/requests/${id}`);
  }
  await writeDocumentAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "admin_saved", eventSource: "admin", detail: input.assignedTo || "" });
  return { ok: true as const };
}

export async function updateDocumentStatus(id: string, status: DocumentRequestStatus, actorEmail: string) {
  const current = await loadDocumentRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (current.paymentStatus !== "paid") return { ok: false as const, message: "Only paid requests can be worked on." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The status could not be updated." };
  const { error } = await supabase.from("document_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { ok: false as const, message: error.message };
  const label = documentStatusLabel(status);
  const body = status === "completed" || status === "delivered"
    ? "Your Document Translation request has been completed. Your translated document and detailed explanation are now available in your dashboard."
    : status === "assigned"
      ? `Your Document Translation request ${current.reference} has been assigned.`
      : `Work has started on your Document Translation request ${current.reference}. Status: ${label}.`;
  await notifyDocumentMember(current.userId, current.email, "Document request update", body, `/document-translation/requests/${id}`);
  await writeDocumentAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "status_updated", eventSource: "admin", previousStatus: current.status, newStatus: status });
  return { ok: true as const };
}

export async function replyToDocumentRequest(id: string, actorName: string, body: string) {
  const current = await loadDocumentRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The reply could not be sent." };
  const { error } = await supabase.from("document_messages").insert({ request_id: id, author_role: "admin", author_name: actorName, body });
  if (error) return { ok: false as const, message: error.message };
  await notifyDocumentMember(current.userId, current.email, "Additional information or a reply", body, `/document-translation/requests/${id}`);
  await writeDocumentAudit({ userId: current.userId, requestId: id, actorEmail: actorName, eventType: "admin_reply", eventSource: "admin", detail: body.slice(0, 180) });
  return { ok: true as const };
}

export async function sendDocumentToUser(id: string, actorEmail: string) {
  const current = await loadDocumentRequest(id, true);
  if (!current) return { ok: false as const, message: "That request could not be found." };
  if (!current.files.some((file) => file.kind === "delivered") && !current.response) {
    return { ok: false as const, message: "Upload the completed work or add the response before sending it." };
  }
  const supabase = await db();
  if (!supabase) return { ok: false as const, message: "The request could not be sent." };
  await supabase.from("document_requests").update({ status: "delivered", updated_at: new Date().toISOString() }).eq("id", id);
  await notifyDocumentMember(
    current.userId,
    current.email,
    "Document request completed",
    "Your Document Translation request has been completed. Your translated document and detailed explanation are now available in your dashboard.",
    `/document-translation/requests/${id}`,
  );
  await writeDocumentAudit({ userId: current.userId, requestId: id, actorEmail, eventType: "delivered", eventSource: "admin", previousStatus: current.status, newStatus: "delivered" });
  return { ok: true as const };
}

export async function markDocumentPaid(requestId: string, paymentReference: string) {
  const supabase = createServiceClient() ?? (await createSupabaseServer());
  if (!supabase) return { ok: false as const, message: "The document request could not be updated." };
  const current = await loadDocumentRequest(requestId, true);
  if (!current) return { ok: false as const, message: "The document request could not be found." };
  if (current.paymentStatus === "paid") return { ok: true as const };
  const receipt = `DOCR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { error } = await supabase.from("document_requests").update({
    status: "paid",
    payment_status: "paid",
    receipt_number: receipt,
    payment_reference: paymentReference,
    paid_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }).eq("id", requestId).eq("payment_status", "payment_pending");
  if (error) return { ok: false as const, message: error.message };
  await notifyDocumentMember(
    current.userId,
    current.email,
    "Payment Successful",
    "Thank you! Your payment has been received successfully. Our Document Translation Team is now reviewing your request. You will receive a notification once your completed document is ready.",
    `/document-translation/requests/${requestId}`,
  );
  await notifyAdmins({ kind: "translation", title: `Document request ${current.reference}`, body: `${current.fullName} · ${documentServiceLabel(current.serviceType)}`, href: "/admin/translation", requestId });
  await writeDocumentAudit({ userId: current.userId, requestId, eventType: "payment_paid", eventSource: "webhook", previousStatus: current.status, newStatus: "paid", detail: receipt });
  return { ok: true as const };
}
