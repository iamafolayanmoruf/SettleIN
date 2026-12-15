import { requirePermission } from "@/lib/admin/permissions";
import { deleteStay, listStays, loadAnyStay, saveStay } from "@/lib/accommodation/workflow-store";
import { formatPounds, selectedOption, stageLabels, stageMessage, supportDecision, optionTotal } from "@/lib/accommodation/workflow";
import { sendPartnerMail } from "@/lib/partner/mail";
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
  const body = (await request.json().catch(() => null)) as { id?: string; action?: string; payload?: Record<string, unknown> } | null;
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
  if ((body.action === "move" || body.action === "approve" || body.action === "confirm_paid" || body.action === "save_option" || body.action === "mark_paid" || body.action === "approve_request" || body.action === "decline_request" || body.action === "reject") && body.payload?.reviewed !== true) {
    return Response.json({ message: "Review the request before moving it to another stage." }, { status: 400 });
  }
  const result = supportDecision(stay.workflow, body.action, body.payload ?? {}, "Accommodation team");
  if ("error" in result && result.error) return Response.json({ message: result.error }, { status: 400 });
  const workflow = result.workflow!;
  const notice = noticeFor(body.action, stageMessage(workflow.stage, workflow.payment.status === "paid"), workflow.supportDeclineReason || workflow.declineReason);
  await saveStay(stay, workflow, notice);
  if (body.action === "confirm_paid" && stay.email) {
    const option = selectedOption(workflow);
    const lines = [
      `Receipt for ${stay.fullName}`,
      `Booking ${workflow.confirmationNumber || stay.id}`,
      option ? `Place: ${option.name}` : "",
      option?.address ? `Address: ${option.address}` : "",
      option ? `Amount: ${formatPounds(optionTotal(option))}` : "",
      `Check-in: ${stay.moveInDate || "Not set"}`,
      `City: ${stay.city}`,
      workflow.payment.transactionId ? `Payment reference: ${workflow.payment.transactionId}` : "",
    ].filter(Boolean).join("\n");
    await sendPartnerMail(stay.email, "Your accommodation receipt", lines);
  }
  return Response.json({ ok: true, stage: workflow.stage });
}

async function upload(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ message: "Choose an image or video." }, { status: 400 });
  if (file.size > 8_000_000) return Response.json({ message: "Keep each file under 8 MB." }, { status: 400 });
  const admin = createServiceClient();
  if (!admin) return Response.json({ message: "File storage is not connected. Paste an image or video link instead." }, { status: 400 });
  const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-").slice(-40)}`;
  const saved = await admin.storage.from("accommodation-media").upload(path, file, { contentType: file.type, upsert: false });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  const url = admin.storage.from("accommodation-media").getPublicUrl(path).data.publicUrl;
  return Response.json({ url });
}

function noticeFor(action: string, fallback: string, reason = "") {
  if (action === "approve_request") return { subject: "Accommodation request approved", body: "The support team approved your request and is looking for a place." };
  if (action === "decline_request") return { subject: "Accommodation request declined", body: reason || "The support team declined this request." };
  if (action === "save_option") return { subject: "Accommodation options are ready", body: "The accommodation team has added a place for you to view." };
  if (action === "approve") return { subject: "Accommodation approved", body: "Your accommodation has been approved. Payment is now required." };
  if (action === "reject") return { subject: "Accommodation update", body: reason || fallback };
  if (action === "search") return { subject: "Accommodation update", body: fallback };
  if (action === "more_info") return { subject: "The accommodation team needs a detail", body: fallback };
  if (action === "mark_paid") return { subject: "Payment received", body: "The support team will confirm your payment." };
  if (action === "confirm_paid" || action === "complete") return { subject: "Accommodation completed", body: "Your receipt and accommodation details are on the way by email." };
  return undefined;
}
