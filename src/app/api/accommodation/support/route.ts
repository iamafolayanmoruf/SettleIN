import { requirePermission } from "@/lib/admin/permissions";
import { deleteStay, listStays, loadAnyStay, saveStay } from "@/lib/accommodation/workflow-store";
import { formatPounds, selectedOption, stageLabels, stageMessage, supportDecision, optionTotal, type StayWorkflow } from "@/lib/accommodation/workflow";
import type { AccommodationRequest } from "@/lib/accommodation/types";
import { sendSettlingInMail } from "@/lib/mail/send";
import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const stays = await listStays();
  return Response.json({
    stays: stays.map((stay) => ({
      id: stay.id,
      fullName: stay.fullName,
      email: stay.email,
      phone: stay.phone,
      city: stay.city,
      area: stay.area,
      postcodeDistrict: stay.postcodeDistrict,
      moveInDate: stay.moveInDate,
      stayLength: stay.stayLength,
      occupants: stay.occupants,
      budget: stay.budget,
      accommodationType: stay.accommodationType,
      furnished: stay.furnished,
      notes: stay.notes,
      createdAt: stay.createdAt,
      stage: stay.workflow.stage,
      stageLabel: stageLabels[stay.workflow.stage],
      workflow: stay.workflow,
    })),
  });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) return upload(request);
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string; payload?: Record<string, unknown>; name?: string; type?: string; size?: number } | null;
  if (body?.action === "sign_upload") return signUpload(body);
  if (body?.action === "delete" && body.id) {
    try {
      await deleteStay(body.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "That request could not be deleted.";
      return Response.json({ message }, { status: 400 });
    }
    return Response.json({ ok: true, message: "Request deleted. It has also been removed from the member's dashboard." });
  }
  const stay = body?.id ? await loadAnyStay(body.id) : null;
  if (!stay || !body?.action) return Response.json({ message: "Choose a request." }, { status: 400 });
  if ((body.action === "move" || body.action === "approve" || body.action === "confirm_paid" || body.action === "mark_paid" || body.action === "approve_request" || body.action === "decline_request" || body.action === "reject") && body.payload?.reviewed !== true) {
    return Response.json({ message: "Review the request before moving it to another stage." }, { status: 400 });
  }
  const result = supportDecision(stay.workflow, body.action, body.payload ?? {}, "Accommodation team");
  if ("error" in result && result.error) return Response.json({ message: result.error }, { status: 400 });
  const workflow = result.workflow!;
  const notice = noticeFor(body.action, stageMessage(workflow.stage, workflow.payment.status === "paid"), workflow.supportDeclineReason || workflow.declineReason);
  await saveStay(stay, workflow, notice);
  if (body.action === "confirm_paid" && stay.email) {
    await sendAccommodationPack(stay.email, stay.fullName, stay, workflow);
  }
  return Response.json({ ok: true, stage: workflow.stage });
}

const imageLimit = 10 * 1024 * 1024;
const videoLimit = 25 * 1024 * 1024;

function mediaKind(type: string, name: string) {
  if (type.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(name)) return "image" as const;
  if (type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(name)) return "video" as const;
  return null;
}

function sizeMessage(kind: "image" | "video", size: number) {
  if (kind === "image" && size > imageLimit) return "Pictures must be 10 MB or smaller.";
  if (kind === "video" && size > videoLimit) return "Videos must be 25 MB or smaller.";
  return "";
}

async function signUpload(body: { name?: unknown; type?: unknown; size?: unknown }) {
  const name = String(body.name ?? "file");
  const type = String(body.type ?? "");
  const size = Number(body.size) || 0;
  const kind = mediaKind(type, name);
  if (!kind) return Response.json({ message: "Choose an image or a video." }, { status: 400 });
  const tooBig = sizeMessage(kind, size);
  if (tooBig) return Response.json({ message: tooBig }, { status: 400 });
  const admin = createServiceClient();
  if (!admin) return Response.json({ message: "File storage is not connected." }, { status: 400 });
  const path = `${Date.now()}-${name.replace(/[^a-z0-9.]+/gi, "-").slice(-48)}`;
  const signed = await admin.storage.from("accommodation-media").createSignedUploadUrl(path);
  if (signed.error || !signed.data) return Response.json({ message: signed.error?.message || "The upload could not start." }, { status: 400 });
  const url = admin.storage.from("accommodation-media").getPublicUrl(signed.data.path).data.publicUrl;
  return Response.json({ path: signed.data.path, token: signed.data.token, url });
}

async function upload(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ message: "Choose an image or a video." }, { status: 400 });
  const kind = mediaKind(file.type, file.name);
  if (!kind) return Response.json({ message: "Choose an image or a video." }, { status: 400 });
  const tooBig = sizeMessage(kind, file.size);
  if (tooBig) return Response.json({ message: tooBig }, { status: 400 });
  const admin = createServiceClient();
  if (!admin) return Response.json({ message: "File storage is not connected." }, { status: 400 });
  const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-").slice(-48)}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const saved = await admin.storage.from("accommodation-media").upload(path, bytes, { contentType: file.type || (kind === "image" ? "image/jpeg" : "video/mp4"), upsert: false });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  const url = admin.storage.from("accommodation-media").getPublicUrl(saved.data.path).data.publicUrl;
  return Response.json({ url });
}

async function sendAccommodationPack(to: string, name: string, stay: AccommodationRequest, workflow: StayWorkflow) {
  const option = selectedOption(workflow);
  const amount = formatPounds(workflow.payment.amountPence || (option ? optionTotal(option) : 0));
  const rows = [
    ["Booking", workflow.confirmationNumber || stay.id],
    ["Place", option?.name || "Not provided yet"],
    ["Address", option?.address || "Not provided yet"],
    ["City", [stay.city, stay.area].filter(Boolean).join(", ") || "Not provided yet"],
    ["Move-in", stay.moveInDate || "Not set"],
    ["Length of stay", stay.stayLength || "Not set"],
    ["Amount paid", amount],
    ["Deposit", option?.depositPence ? formatPounds(option.depositPence) : "Not provided yet"],
    ["Bedrooms", option?.bedrooms || "Not provided yet"],
    ["Bathrooms", option?.bathrooms || "Not provided yet"],
    ["Bills", option?.bills || "Not provided yet"],
    ["Parking", option?.parking ? "Parking space" : "No parking listed"],
    ["Wi-Fi", option?.wifi ? "Included" : "Not listed"],
    ["Furnished", option?.furnished || "Not provided yet"],
    ["Payment", workflow.payment.method || "Card"],
    ["Reference", workflow.payment.transactionId || "Not provided yet"],
  ];
  const htmlRows = rows.map(([label, value]) => `<tr><td style="padding:8px 0;color:#516175;">${esc(label)}</td><td style="padding:8px 0;text-align:right;font-weight:700;">${esc(value)}</td></tr>`).join("");
  const pictures = (option?.images ?? []).map((url) => `<p style="margin:8px 0;"><a href="${esc(url)}">View picture</a></p>`).join("");
  const html = `<!doctype html><body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#10233a;"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;"><tr><td align="center"><table width="100%" style="max-width:560px;background:#fff;border-radius:24px;padding:32px;"><tr><td><p style="margin:0;font-weight:700;color:#0b63f3;">SETTLINGIN</p><h1 style="font-family:Georgia,serif;font-size:28px;">Your accommodation is confirmed</h1><p style="font-size:15px;line-height:1.6;color:#516175;">Hello ${esc(name || "there")}. Payment is confirmed and this request is complete. Here is everything you need for the place.</p><table width="100%" style="margin-top:16px;">${htmlRows}</table><p style="font-size:15px;line-height:1.6;">${esc(option?.description || "No extra description was added.")}</p>${pictures}<p style="font-size:13px;line-height:1.6;color:#516175;">This email is from the support team handling your accommodation.</p></td></tr></table></td></tr></table></body>`;
  const text = [`Hello ${name || "there"}. Your accommodation is confirmed.`, ...rows.map(([label, value]) => `${label}: ${value}`), option?.description || ""].join("\n");
  await sendSettlingInMail({ to, subject: "Your accommodation is confirmed", html, text });
}

function esc(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}

function noticeFor(action: string, fallback: string, reason = "") {
  if (action === "approve_request") return { subject: "Accommodation request approved", body: "The support team approved your request and is looking for a place." };
  if (action === "decline_request") return { subject: "Accommodation request declined", body: reason || "The support team declined this request." };
  if (action === "move" && fallback.includes("Accommodation options are ready")) return { subject: "Accommodation options are ready", body: "The support team has published places for you to compare." };
  if (action === "save_option") return undefined;
  if (action === "approve") return { subject: "Accommodation approved", body: "Your accommodation has been approved. Payment is now required." };
  if (action === "reject") return { subject: "Accommodation update", body: reason || fallback };
  if (action === "search") return { subject: "Accommodation update", body: fallback };
  if (action === "more_info") return { subject: "The accommodation team needs a detail", body: fallback };
  if (action === "mark_paid") return { subject: "Payment received", body: "The support team will confirm your payment." };
  if (action === "confirm_paid" || action === "complete") return { subject: "Accommodation completed", body: "Your receipt and accommodation details are on the way by email." };
  return undefined;
}
