import { getSupabase } from "@/lib/supabase/client";
import type { AccountProfile } from "@/lib/auth/types";
import { mergeApplication, type PartnerApplication, type PartnerFile } from "./model";

const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const documentKindLabels: Record<string, string> = {
  "identity-document": "Identity document",
  "profile-selfie": "Profile photo",
  "right-to-work": "Right to work document",
  "licence-front": "Driving licence (front)",
  "licence-back": "Driving licence (back)",
  "private-hire-driver": "Private hire driver licence",
  "dbs-certificate": "DBS certificate",
  dbs: "DBS certificate",
  v5c: "V5C logbook",
  "private-hire-vehicle": "Private hire vehicle licence",
  "private-hire": "Private hire vehicle licence",
  "vehicle-insurance": "Insurance certificate",
  "vehicle-mot": "MOT certificate",
  "vehicle-v5c": "V5C logbook",
  "vehicle-inspection": "Vehicle inspection certificate",
  "bank-statement": "Bank statement",
  "proof-of-address": "Proof of address",
  "company-registration": "Company registration",
  "vehicle-front": "Vehicle front",
  "vehicle-rear": "Vehicle rear",
  "vehicle-left": "Vehicle left side",
  "vehicle-right": "Vehicle right side",
  "vehicle-interior": "Vehicle interior",
  "vehicle-boot": "Vehicle boot",
};

export function documentKindLabel(kind: string) {
  return documentKindLabels[kind] || kind;
}

export async function loadPartnerApplication(account: AccountProfile) {
  const supabase = getSupabase();
  if (!supabase) return { status: "draft", reviewNote: "", form: mergeApplication(account, null), submittedAt: "", reviewedAt: "" };
  const { data } = await supabase.from("partner_applications").select("status, payload, review_note, submitted_at, reviewed_at").eq("user_id", account.id).maybeSingle();
  const form = mergeApplication(account, data?.payload ?? null);
  const bank = await supabase.rpc("read_partner_bank", { account: account.id });
  if (bank.data && typeof bank.data === "object") {
    const row = bank.data as { bankName?: string; accountHolder?: string; accountNumber?: string; sortCode?: string };
    form.bank = {
      ...form.bank,
      bankName: row.bankName || form.bank.bankName,
      accountHolder: row.accountHolder || form.bank.accountHolder,
      accountNumber: row.accountNumber || "",
      sortCode: row.sortCode || "",
    };
  }
  return {
    status: String(data?.status ?? "draft"),
    reviewNote: String(data?.review_note ?? ""),
    submittedAt: String(data?.submitted_at ?? ""),
    reviewedAt: String(data?.reviewed_at ?? ""),
    form,
  };
}

export async function savePartnerApplication(userId: string, form: PartnerApplication) {
  const supabase = getSupabase();
  if (!supabase) return { ok: false as const, message: "Sign in again to save this application." };
  const payload = {
    ...form,
    bank: { bankName: form.bank.bankName, accountHolder: form.bank.accountHolder, accountNumber: "", sortCode: "", statement: form.bank.statement },
    nationalInsurance: form.nationalInsurance.replace(/\s+/g, "").toUpperCase(),
  };
  const saved = await supabase.from("partner_applications").upsert({
    user_id: userId,
    category: form.category,
    payload,
    updated_at: new Date().toISOString(),
  });
  if (saved.error) return { ok: false as const, message: saved.error.message };
  await supabase.from("partner_applications").update({ status: "in_progress" }).eq("user_id", userId).eq("status", "draft");
  await supabase.from("profiles").update({ verification_status: "in_progress" }).eq("id", userId).in("verification_status", ["not_submitted", "draft"]);
  if (/^\d{8}$/.test(form.bank.accountNumber) && /^\d{6}$/.test(form.bank.sortCode)) {
    const bank = await supabase.rpc("save_partner_bank", {
      bank_name: form.bank.bankName,
      holder: form.bank.accountHolder,
      account_number: form.bank.accountNumber,
      sort_code: form.bank.sortCode,
    });
    if (bank.error) return { ok: false as const, message: bank.error.message };
  }
  await supabase.from("profiles").update({
    first_name: form.personal.firstName.trim(),
    other_name: form.personal.otherName.trim(),
    last_name: form.personal.lastName.trim(),
    phone: form.personal.phone.trim(),
    date_of_birth: form.personal.dateOfBirth || null,
    postcode: form.personal.postcode.trim().toUpperCase(),
    city: form.personal.city.trim(),
    nationality: form.personal.nationality.trim(),
    cities_covered: form.professional.cities.trim(),
    areas_covered: form.professional.areas.trim(),
    postcodes_covered: form.professional.postcodes.trim(),
    national_insurance: payload.nationalInsurance,
    partner_role: form.category,
  }).eq("id", userId);
  return { ok: true as const };
}

export async function uploadPartnerFile(userId: string, kind: string, file: File): Promise<{ ok: true; file: PartnerFile; previewUrl: string } | { ok: false; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: "Sign in again to upload this file." };
  if (!imageTypes.has(file.type) && file.type !== "application/pdf") return { ok: false, message: "Upload a JPG, PNG, WebP, or PDF." };
  if (file.size > 10 * 1024 * 1024) return { ok: false, message: "Each file must be under 10 MB." };
  const slug = kind.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "file";
  const path = `${userId}/${slug}-${Date.now()}.${ext}`;
  const uploaded = await supabase.storage.from("driver-documents").upload(path, file, { contentType: file.type });
  if (uploaded.error) return { ok: false, message: uploaded.error.message };
  const label = documentKindLabel(kind);
  const existing = await supabase.from("account_documents").select("id, file_url, kind").eq("account_id", userId).in("kind", [kind, label]).order("created_at", { ascending: false }).limit(1);
  const previous = existing.data?.[0];
  const row = { account_id: userId, kind: label, file_name: file.name, file_url: path, status: "pending", updated_at: new Date().toISOString() };
  const saved = previous
    ? await supabase.from("account_documents").update(row).eq("id", previous.id)
    : await supabase.from("account_documents").insert(row);
  if (saved.error) return { ok: false, message: saved.error.message };
  const signed = await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 30);
  return { ok: true, file: { path, fileName: file.name }, previewUrl: signed.data?.signedUrl ?? "" };
}

export async function submitPartnerApplication() {
  const response = await fetch("/api/partner/application", { method: "POST" });
  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) return { ok: false as const, message: body?.message || "The application could not be submitted." };
  return { ok: true as const, message: body?.message || "Your application is under review." };
}
