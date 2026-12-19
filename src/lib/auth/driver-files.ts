import { getSupabase } from "@/lib/supabase/client";

export const driverDocumentKinds = {
  licence: "Driving licence",
  dbs: "DBS certificate",
  vehicle: "Vehicle photo",
} as const;

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function checkImage(file: File, label: string) {
  if (!imageTypes.has(file.type)) return `${label} needs a JPG, PNG, or WebP picture.`;
  if (file.size > 5 * 1024 * 1024) return `${label} must be under 5 MB.`;
  return "";
}

export function checkDocument(file: File, label: string) {
  if (!imageTypes.has(file.type) && file.type !== "application/pdf") return `${label} needs a JPG, PNG, WebP, or PDF file.`;
  if (file.size > 8 * 1024 * 1024) return `${label} must be under 8 MB.`;
  return "";
}

export async function uploadProfilePhoto(userId: string, file: File) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to upload a photo." };
  const problem = checkImage(file, "The profile photo");
  if (problem) return { ok: false as const, message: problem };
  const path = `${userId}/avatar`;
  const uploaded = await supabase.storage.from("profile-photos").upload(path, file, { upsert: true, contentType: file.type });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  const { data } = supabase.storage.from("profile-photos").getPublicUrl(path);
  const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;
  const saved = await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", userId);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("settlingin-profile", { detail: { avatarUrl } }));
  return { ok: true as const, avatarUrl };
}

export async function uploadDriverDocument(userId: string, kind: string, file: File) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to upload this file." };
  const problem = kind === driverDocumentKinds.vehicle ? checkImage(file, "The vehicle picture") : checkDocument(file, kind);
  if (problem) return { ok: false as const, message: problem };
  const slug = kind.toLowerCase().replace(/[^a-z]+/g, "-");
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "file";
  const path = `${userId}/${slug}-${Date.now()}.${ext}`;
  const uploaded = await supabase.storage.from("driver-documents").upload(path, file, { contentType: file.type, upsert: false });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  const existing = await supabase.from("account_documents").select("id, file_url").eq("account_id", userId).eq("kind", kind).order("created_at", { ascending: false }).limit(1);
  if (existing.error) return { ok: false as const, message: existing.error.message };
  const previous = existing.data?.[0];
  const row = { account_id: userId, kind, file_name: file.name, file_url: path, status: "pending", updated_at: new Date().toISOString() };
  const saved = previous
    ? await supabase.from("account_documents").update(row).eq("id", previous.id)
    : await supabase.from("account_documents").insert(row);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  const oldPath = typeof previous?.file_url === "string" ? previous.file_url : "";
  if (oldPath && !oldPath.startsWith("http") && oldPath !== path) {
    await supabase.storage.from("driver-documents").remove([oldPath]);
  }
  const signed = await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 30);
  return { ok: true as const, path, fileName: file.name, previewUrl: signed.data?.signedUrl ?? "" };
}

export type StoredDocument = { id: string; kind: string; fileName: string; previewUrl: string; status: string; reviewNote: string };

export async function loadDriverDocuments(userId: string) {
  const supabase = getSupabase();
  if (!supabase) return [] as StoredDocument[];
  const { data } = await supabase.from("account_documents").select("id, kind, file_name, file_url, status, review_note").eq("account_id", userId);
  const rows = data ?? [];
  return Promise.all(rows.map(async (row) => {
    const path = String(row.file_url ?? "");
    const status = String(row.status ?? "pending");
    const signed = status === "approved" ? null : path.startsWith("http") ? { data: { signedUrl: path } } : path ? await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 30) : null;
    return {
      id: String(row.id),
      kind: String(row.kind),
      fileName: String(row.file_name ?? ""),
      previewUrl: signed?.data?.signedUrl ?? "",
      reviewNote: String(row.review_note ?? ""),
      status: status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : status === "requested" ? "Requested" : "Pending",
    };
  }));
}

export async function uploadFollowUp(userId: string, documentId: string, file: File) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to upload this file." };
  const problem = checkDocument(file, "This document");
  if (problem) return { ok: false as const, message: problem };
  const current = await supabase.from("account_documents").select("id, status").eq("id", documentId).eq("account_id", userId).maybeSingle();
  if (!current.data || !["requested", "rejected", "pending"].includes(String(current.data.status))) {
    return { ok: false as const, message: "This document is not waiting for a file." };
  }
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "file";
  const path = `${userId}/follow-up-${Date.now()}.${ext}`;
  const uploaded = await supabase.storage.from("driver-documents").upload(path, file, { contentType: file.type });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  const saved = await supabase.from("account_documents").update({
    file_name: file.name,
    file_url: path,
    status: "pending",
    updated_at: new Date().toISOString(),
  }).eq("id", documentId).eq("account_id", userId);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  return { ok: true as const, fileName: file.name };
}

export async function submitDriverVerification(userId: string) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to submit." };
  const saved = await supabase.from("profiles").update({ verification_status: "pending" }).eq("id", userId);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  await supabase.from("partner_applications").update({
    status: "pending",
    submitted_at: new Date().toISOString(),
    info_deadline: null,
    reminders: "",
  }).eq("user_id", userId).in("status", ["draft", "in_progress", "not_submitted", "rejected"]);
  return { ok: true as const, message: "" };
}

export async function submitPartnerReview() {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to submit." };
  const resubmitted = await supabase.rpc("resubmit_partner_documents");
  if (resubmitted.error) return { ok: false as const, message: resubmitted.error.message };
  if (resubmitted.data !== true) return { ok: false as const, message: "Choose every requested document, then press Submit." };
  return { ok: true as const, message: "Submitted. Your application is under review." };
}
