import { sendPartnerMail } from "@/lib/partner/mail";
import { categoryLabel } from "@/lib/partner/model";
import { isAdmin } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function adminClient() {
  if (!(await isAdmin())) return null;
  return createSupabaseServer();
}

const fileLabels: Record<string, string> = {
  "identity.document": "Identity document",
  "identity.selfie": "Profile photo",
  "rightToWork.document": "Right to work document",
  "driver.licenceFront": "Driving licence (front)",
  "driver.licenceBack": "Driving licence (back)",
  "driver.photos.front": "Vehicle front",
  "driver.photos.rear": "Vehicle rear",
  "driver.photos.left": "Vehicle left side",
  "driver.photos.right": "Vehicle right side",
  "driver.photos.interior": "Vehicle interior",
  "driver.photos.boot": "Vehicle boot",
  "driver.insurance": "Insurance certificate",
  "driver.mot": "MOT certificate",
  "driver.v5c": "V5C logbook",
  "driver.privateHire": "Private hire licence",
  "assistant.dbs": "DBS certificate",
  "accommodation.proofOfAddress": "Proof of address",
  "accommodation.companyRegistration": "Company registration",
};

function filesIn(value: unknown, trail: string, found: { label: string; path: string; fileName: string }[]) {
  if (!value || typeof value !== "object") return;
  const file = value as { path?: unknown; fileName?: unknown };
  if (typeof file.path === "string" && file.path) {
    found.push({ label: fileLabels[trail] ?? "Document", path: file.path, fileName: String(file.fileName ?? "Document") });
    return;
  }
  for (const [key, child] of Object.entries(value)) filesIn(child, trail ? `${trail}.${key}` : key, found);
}

export async function GET(request: Request) {
  const supabase = await adminClient();
  if (!supabase) return Response.json({ message: "Sign in as an admin to review applications." }, { status: 401 });
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) {
    const { data, error } = await supabase.from("partner_applications").select("user_id, category, status, submitted_at, reviewed_at, review_note").order("submitted_at", { ascending: false });
    if (error) return Response.json({ message: error.message }, { status: 500 });
    const ids = (data ?? []).map((row) => row.user_id);
    const profiles = ids.length ? await supabase.from("profiles").select("id, first_name, last_name").in("id", ids) : { data: [] };
    const names = new Map((profiles.data ?? []).map((row) => [row.id, `${row.first_name} ${row.last_name}`.trim()]));
    return Response.json({
      applications: (data ?? []).map((row) => ({
        userId: row.user_id,
        name: names.get(row.user_id) || "Partner",
        category: categoryLabel(row.category),
        status: row.status,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        reviewNote: row.review_note,
      })),
    });
  }
  const { data } = await supabase.from("partner_applications").select("*").eq("user_id", userId).maybeSingle();
  if (!data) return Response.json({ message: "That application was not found." }, { status: 404 });
  const bank = await supabase.rpc("read_partner_bank", { account: userId });
  const found: { label: string; path: string; fileName: string; url: string }[] = [];
  filesIn(data.payload, "", found);
  const documents = await Promise.all(found.map(async (file) => {
    const signed = await supabase.storage.from("driver-documents").createSignedUrl(file.path, 60 * 20);
    return { ...file, url: signed.data?.signedUrl ?? "" };
  }));
  const extras = await supabase.from("account_documents").select("id, kind, file_name, file_url, status, review_note").eq("account_id", userId).in("status", ["requested", "pending", "rejected"]).order("created_at", { ascending: false });
  const followUps = await Promise.all((extras.data ?? []).map(async (row) => {
    const path = String(row.file_url ?? "");
    const signed = path && !path.startsWith("http") ? await supabase.storage.from("driver-documents").createSignedUrl(path, 60 * 20) : null;
    return {
      id: row.id,
      kind: row.kind,
      fileName: row.file_name,
      status: row.status,
      reviewNote: row.review_note,
      url: path.startsWith("http") ? path : signed?.data?.signedUrl ?? "",
    };
  }));
  return Response.json({
    application: {
      userId,
      category: categoryLabel(String(data.category)),
      status: data.status,
      payload: data.payload,
      reviewNote: data.review_note,
      internalNote: data.internal_note,
      reviewedBy: data.reviewed_by,
      reviewedAt: data.reviewed_at,
      submittedAt: data.submitted_at,
      bank: bank.data ?? null,
      documents,
      followUps,
    },
  });
}

export async function POST(request: Request) {
  const supabase = await adminClient();
  if (!supabase) return Response.json({ message: "Sign in as an admin to review applications." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { userId?: string; decision?: string; note?: string; documentTitle?: string; documentId?: string; documentStatus?: string } | null;
  const userId = body?.userId ?? "";
  const decision = body?.decision ?? "";
  if (!userId || !["approved", "rejected", "more_info", "note", "request_document", "review_document"].includes(decision)) {
    return Response.json({ message: "Choose an application and a decision." }, { status: 400 });
  }
  if (decision === "request_document" || decision === "review_document") {
    const result = await reviewExtraDocument(supabase, userId, decision, body);
    return Response.json(result.body, { status: result.status });
  }
  const reviewed = await supabase.rpc("review_partner_application", { account: userId, decision, note: body?.note ?? "" });
  if (reviewed.error) return Response.json({ message: reviewed.error.message }, { status: 500 });
  if (decision === "approved") await saveApprovedPhoto(supabase, userId);
  const email = typeof reviewed.data === "string" ? reviewed.data : "";
  const subject = decision === "approved" ? "Your SettlingIN partner application is approved" : decision === "rejected" ? "Your SettlingIN partner application was not approved" : decision === "more_info" ? "SettlingIN needs more information" : "";
  const message = decision === "approved"
    ? "Your application is approved. Sign in and the partner dashboard is open."
    : decision === "rejected"
      ? `Your application was not approved. ${body?.note ?? ""} You can update your documents and submit again.`
      : decision === "more_info"
        ? `We need more information before a decision. ${body?.note ?? ""}`
        : "";
  if (email && subject) await sendPartnerMail(email, subject, message);
  const saved = decision === "approved"
    ? "Approved. The documents are saved on the partner profile."
    : decision === "note"
      ? "Internal note saved."
      : "The partner has been updated and notified.";
  return Response.json({ ok: true, message: saved });
}

async function reviewExtraDocument(supabase: NonNullable<Awaited<ReturnType<typeof adminClient>>>, userId: string, decision: string, body: { note?: string; documentTitle?: string; documentId?: string; documentStatus?: string } | null) {
  const note = body?.note?.trim().slice(0, 500) ?? "";
  if (decision === "request_document") {
    const title = body?.documentTitle?.trim().slice(0, 80) ?? "";
    if (!title) return { status: 400, body: { message: "Name the document you need." } };
    const inserted = await supabase.from("account_documents").insert({ account_id: userId, kind: title, file_name: "", file_url: "", status: "requested", review_note: note });
    if (inserted.error) return { status: 500, body: { message: inserted.error.message } };
    await supabase.from("account_notices").insert({ account_id: userId, channel: "in_app", subject: "SettlingIN needs another document", body: `${title}. ${note} Open Verification and upload it.`.trim() });
    return { status: 200, body: { ok: true, message: "Requested. It now shows on the partner verification page." } };
  }
  const documentId = body?.documentId ?? "";
  const documentStatus = body?.documentStatus ?? "";
  if (!documentId || !["approved", "rejected", "requested"].includes(documentStatus)) {
    return { status: 400, body: { message: "Choose approve, deny, or request a new file." } };
  }
  const updated = await supabase.from("account_documents").update({ status: documentStatus, review_note: note, updated_at: new Date().toISOString() }).eq("id", documentId).eq("account_id", userId).select("kind").maybeSingle();
  if (updated.error || !updated.data) return { status: 500, body: { message: updated.error?.message || "That document could not be updated." } };
  const kind = String(updated.data.kind);
  const subject = documentStatus === "approved" ? `${kind} is approved` : documentStatus === "rejected" ? `${kind} was not accepted` : `Please upload a new ${kind}`;
  const text = documentStatus === "approved" ? `${kind} is approved and saved on your profile.` : documentStatus === "rejected" ? `${kind} was not accepted. ${note} Upload a new file from Verification.` : `Please upload a new ${kind}. ${note} Open Verification.`;
  await supabase.from("account_notices").insert({ account_id: userId, channel: "in_app", subject, body: text.trim() });
  const message = documentStatus === "approved" ? "Document approved." : documentStatus === "rejected" ? "Document denied. The partner can upload another." : "A new file was requested.";
  return { status: 200, body: { ok: true, message } };
}

async function saveApprovedPhoto(supabase: NonNullable<Awaited<ReturnType<typeof adminClient>>>, userId: string) {
  const { data } = await supabase.from("partner_applications").select("payload").eq("user_id", userId).maybeSingle();
  const payload = data?.payload as { identity?: { selfie?: { path?: string } } } | null;
  const path = payload?.identity?.selfie?.path ?? "";
  if (!/\.(jpe?g|png|webp)$/i.test(path)) return;
  const downloaded = await supabase.storage.from("driver-documents").download(path);
  if (downloaded.error || !downloaded.data) return;
  const ext = path.split(".").pop()?.toLowerCase() || "jpg";
  const dest = `${userId}/avatar.${ext}`;
  const uploaded = await supabase.storage.from("profile-photos").upload(dest, downloaded.data, { upsert: true, contentType: downloaded.data.type || "image/jpeg" });
  if (uploaded.error) return;
  const { data: pub } = supabase.storage.from("profile-photos").getPublicUrl(dest);
  await supabase.from("profiles").update({ avatar_url: `${pub.publicUrl}?v=${Date.now()}` }).eq("id", userId);
}
