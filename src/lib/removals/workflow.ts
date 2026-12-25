import { saveAccountNotice } from "@/lib/notifications/save";
import { sendPartnerMail } from "@/lib/partner/mail";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import type { ServiceRequest } from "@/lib/requests/shared";

export function removalsStatusLabel(status: string) {
  if (status === "submitted") return "Request Pending";
  if (status === "awaiting_payment") return "Confirmed — pay now";
  if (status === "paid") return "Paid";
  if (status === "completed" || status === "closed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return status.replaceAll("_", " ");
}

export function priceLabel(pence: string | number) {
  const amount = Number(pence);
  if (!Number.isFinite(amount) || amount <= 0) return "";
  return `£${(amount / 100).toFixed(2)}`;
}

export function hideRemovalsDriverContact(request: ServiceRequest): ServiceRequest {
  if (request.kind !== "removals" || request.status === "paid" || request.status === "completed" || request.status === "closed") return request;
  const details = { ...request.details };
  delete details.driverName;
  delete details.driverPhone;
  delete details.driverId;
  return { ...request, details };
}

async function writer() {
  return createServiceClient() ?? (await createSupabaseServer());
}

export async function markRemovalsPaid(requestId: string) {
  const supabase = await writer();
  if (!supabase) return { ok: false as const, message: "The removals request could not be updated." };
  const current = await supabase.from("service_requests").select("id, kind, user_id, email, full_name, status, details").eq("id", requestId).maybeSingle();
  if (current.error || !current.data || current.data.kind !== "removals") return { ok: false as const, message: "The removals request could not be found." };
  if (current.data.status === "paid" || current.data.status === "completed" || current.data.status === "closed") return { ok: true as const };
  if (current.data.status !== "awaiting_payment") return { ok: false as const, message: "This removals request is not ready for payment." };
  const details = current.data.details && typeof current.data.details === "object" && !Array.isArray(current.data.details) ? current.data.details as Record<string, unknown> : {};
  const updated = await supabase.from("service_requests").update({ status: "paid", details: { ...details, paidAt: new Date().toISOString() } }).eq("id", requestId).eq("status", "awaiting_payment").select("id").maybeSingle();
  if (updated.error || !updated.data) return { ok: false as const, message: updated.error?.message || "The removals payment could not be recorded." };

  const driverName = String(details.driverName ?? "your driver");
  const driverPhone = String(details.driverPhone ?? "");
  const memberName = String(details.memberName || current.data.full_name || "A member");
  const memberPhone = String(details.memberPhone ?? "");
  const from = String(details.from ?? "");
  const to = String(details.to ?? "");
  const luggage = String(details.luggage ?? "");
  if (current.data.user_id) {
    await saveAccountNotice(supabase, {
      accountId: current.data.user_id,
      title: "Removals payment received",
      body: `Your removals payment is confirmed. Driver: ${driverName}${driverPhone ? `, ${driverPhone}` : ""}.`,
      category: "System Update",
      href: `/dashboard/requests/${requestId}`,
    });
  }
  if (current.data.email) {
    await sendPartnerMail(current.data.email, "Removals payment received", `Your removals payment is confirmed. Driver: ${driverName}${driverPhone ? `, ${driverPhone}` : ""}.`);
  }
  const driverId = String(details.driverId ?? "");
  if (driverId) {
    await saveAccountNotice(supabase, {
      accountId: driverId,
      title: "Removals job ready",
      body: `${memberName} paid for a move from ${from} to ${to}. Luggage: ${luggage || "not given"}.${memberPhone ? ` Phone: ${memberPhone}.` : ""} Email: ${current.data.email}.`,
      category: "System Update",
      href: "/dashboard",
    });
  }
  return { ok: true as const };
}
