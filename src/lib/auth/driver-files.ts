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
  const path = `${userId}/${slug}`;
  const uploaded = await supabase.storage.from("driver-documents").upload(path, file, { upsert: true, contentType: file.type });
  if (uploaded.error) return { ok: false as const, message: uploaded.error.message };
  const existing = await supabase.from("account_documents").select("id").eq("account_id", userId).eq("kind", kind).order("created_at", { ascending: false }).limit(1);
  if (existing.error) return { ok: false as const, message: existing.error.message };
  const row = { account_id: userId, kind, file_name: file.name, file_url: path, status: "pending" };
  const saved = existing.data?.[0]
    ? await supabase.from("account_documents").update(row).eq("id", existing.data[0].id)
    : await supabase.from("account_documents").insert(row);
  if (saved.error) return { ok: false as const, message: saved.error.message };
  return { ok: true as const, path, fileName: file.name };
}

export async function loadDriverDocuments(userId: string) {
  const supabase = getSupabase();
  if (!supabase) return [] as { kind: string; fileName: string; previewUrl: string }[];
  const { data } = await supabase.from("account_documents").select("kind, file_name, file_url").eq("account_id", userId);
  const rows = data ?? [];
  return Promise.all(rows.map(async (row) => {
    const path = String(row.file_url ?? "");
    const signed = path ? await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 30) : null;
    return { kind: String(row.kind), fileName: String(row.file_name ?? ""), previewUrl: signed?.data?.signedUrl ?? "" };
  }));
}
