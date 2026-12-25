import { sendPartnerMail } from "@/lib/partner/mail";
import { requirePermission } from "@/lib/admin/permissions";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminToken } from "@/lib/pickup/admin-auth";
import type { ServiceKind } from "@/lib/requests/store";
import { saveAccountNotice } from "@/lib/notifications/save";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const kinds = new Set(["accommodation", "pickup", "job", "assistance", "driving", "support", "removals", "translation", "citizenship", "cleaning", "remote_software", "career_transition", "skills", "closed"]);

export async function GET(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const kind = new URL(request.url).searchParams.get("kind") ?? "";
  const listed = await listAdminServiceRequests(kinds.has(kind) ? kind : "");
  return Response.json({ requests: listed.requests, message: listed.message });
}

export async function POST(request: Request) {
  const gate = await requirePermission("bookings");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  await supabase.auth.getUser();
  const body = (await request.json().catch(() => null)) as { id?: string; reply?: string; action?: string; summary?: string; assignee?: string; status?: string; matches?: unknown; instructors?: unknown; price?: string; driverId?: string; driverName?: string; driverPhone?: string } | null;
  if (body?.action === "pay_friday") {
    const paid = await supabase.rpc("pay_friday_driver_earnings");
    if (paid.error) return Response.json({ message: paid.error.message }, { status: 400 });
    const count = paid.data && typeof paid.data === "object" && "paid" in paid.data ? Number(paid.data.paid) : 0;
    return Response.json({ ok: true, message: count ? `Sent ${count} Friday payout${count === 1 ? "" : "s"}.` : "No available funds were due this Friday." });
  }
  const id = body?.id?.trim() ?? "";
  const reply = body?.reply?.trim().slice(0, 2000) ?? "";
  if (!id) return Response.json({ message: "Choose a request." }, { status: 400 });
  const token = adminToken();
  if (token) await supabase.rpc("remember_admin_token", { token });
  const { data: auth } = await supabase.auth.getUser();
  const profile = auth.user ? await supabase.from("profiles").select("first_name, last_name").eq("id", auth.user.id).maybeSingle() : { data: null };
  const adminName = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ") || gate.access.email || "SettlingIN";
  if (body?.action === "job_matches") {
    const { cleanJobMatches } = await import("@/lib/requests/job-matches");
    const matches = cleanJobMatches(body.matches);
    if (matches.length === 0) return Response.json({ message: "Add at least one agency or company." }, { status: 400 });
    if (matches.some((item) => item.phone.trim().length < 5 || item.address.trim().length < 5)) {
      return Response.json({ message: "Add the phone number and address for each agency or company." }, { status: 400 });
    }
    const current = await supabase.from("service_requests").select("id, kind, user_id, email, details, status").eq("id", id).maybeSingle();
    if (current.error || !current.data || current.data.kind !== "job") return Response.json({ message: "That job request could not be found." }, { status: 404 });
    const details = current.data.details && typeof current.data.details === "object" && !Array.isArray(current.data.details) ? current.data.details as Record<string, unknown> : {};
    const updated = await supabase.from("service_requests").update({
      details: { ...details, matches: JSON.stringify(matches) },
      status: current.data.status === "completed" || current.data.status === "closed" ? current.data.status : "matches_found",
      replied_at: new Date().toISOString(),
    }).eq("id", id).select("id").maybeSingle();
    if (updated.error || !updated.data) return Response.json({ message: updated.error?.message || "Those details could not be sent." }, { status: 400 });
    const names = matches.map((item) => item.name).join(", ");
    if (current.data.user_id) {
      await supabase.from("account_notices").insert({
        account_id: current.data.user_id,
        channel: "in_app",
        subject: "Details sent",
        body: `Open My Requests, then Job Support, to see every place sent for you: ${names}.`,
      });
    }
    const email = String(current.data.email || "");
    if (email) await sendPartnerMail(email, "Details sent", `Open My Requests, then Job Support, to see every place sent for you: ${names}.`);
    return Response.json({ ok: true, message: "Details sent." });
  }
  if (body?.action === "driving_instructors") {
    const { cleanDrivingInstructors } = await import("@/lib/requests/driving-instructors");
    const instructors = cleanDrivingInstructors(body.instructors);
    if (instructors.length === 0) return Response.json({ message: "Add at least one instructor." }, { status: 400 });
    if (instructors.some((item) => item.phone.trim().length < 5 || item.location.trim().length < 2 || item.pricePerHour.trim().length < 1)) {
      return Response.json({ message: "Add the location, hourly price, and contact number for each instructor." }, { status: 400 });
    }
    const current = await supabase.from("service_requests").select("id, kind, user_id, email, details, status").eq("id", id).maybeSingle();
    if (current.error || !current.data || current.data.kind !== "driving") return Response.json({ message: "That driving lesson request could not be found." }, { status: 404 });
    const details = current.data.details && typeof current.data.details === "object" && !Array.isArray(current.data.details) ? current.data.details as Record<string, unknown> : {};
    const updated = await supabase.from("service_requests").update({
      details: { ...details, instructors: JSON.stringify(instructors) },
      status: current.data.status === "completed" || current.data.status === "closed" ? current.data.status : "instructor_assigned",
      replied_at: new Date().toISOString(),
    }).eq("id", id).select("id").maybeSingle();
    if (updated.error || !updated.data) return Response.json({ message: updated.error?.message || "Those instructors could not be sent." }, { status: 400 });
    const names = instructors.map((item) => item.name).join(", ");
    const notice = `Open My Requests to compare the instructors sent for you: ${names}.`;
    if (current.data.user_id) {
      await supabase.from("account_notices").insert({
        account_id: current.data.user_id,
        channel: "in_app",
        subject: "Driving instructors assigned",
        body: notice,
      });
    }
    const email = String(current.data.email || "");
    if (email) await sendPartnerMail(email, "Driving instructors assigned", notice);
    return Response.json({ ok: true, message: "Instructors sent. The member has been notified." });
  }
  if (body?.action === "driving_status") {
    const next = body.status ?? "";
    if (!["submitted", "instructor_assigned", "in_progress"].includes(next)) return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const current = await supabase.from("service_requests").select("id, kind").eq("id", id).maybeSingle();
    if (current.error || !current.data || current.data.kind !== "driving") return Response.json({ message: "That driving lesson request could not be found." }, { status: 404 });
    const updated = await supabase.from("service_requests").update({ status: next }).eq("id", id).not("status", "in", "(closed,completed,cancelled)");
    if (updated.error) return Response.json({ message: updated.error.message }, { status: 400 });
    return Response.json({ ok: true, message: "Status updated." });
  }
  if (body?.action === "confirm_funds") {
    const confirmed = await supabase.rpc("confirm_driver_earning", { booking_id: id });
    if (confirmed.error) return Response.json({ message: confirmed.error.message }, { status: 400 });
    return Response.json({ ok: true, message: "Funds are now active on the driver partner dashboard. SettlingIN pays them on Friday." });
  }
  if (body?.action === "ride_start" || body?.action === "ride_driver_complete" || body?.action === "ride_member_confirm") {
    const rideAction = body.action === "ride_start" ? "start" : body.action === "ride_driver_complete" ? "driver_complete" : "member_confirm";
    const moved = await supabase.rpc("admin_move_pickup_ride", { booking_id: id, ride_action: rideAction });
    if (moved.error) return Response.json({ message: moved.error.message }, { status: 400 });
    const message = rideAction === "start" ? "Ride marked as started." : rideAction === "driver_complete" ? "Driver completion recorded. Waiting for the member to confirm." : "Member confirmation recorded. The fare is pending until you confirm funds.";
    return Response.json({ ok: true, message });
  }
  if (body?.action === "close" || body?.action === "complete") {
    const current = await supabase.from("service_requests").select("kind").eq("id", id).maybeSingle();
    if (current.data?.kind === "pickup") return Response.json({ message: "Airport pickups are completed by the driver and the member. Use the ride updates on this desk if you need to move one." }, { status: 400 });
    const completed = await supabase.rpc("complete_service_request", {
      request_id: id,
      summary: body.summary?.trim().slice(0, 2000) ?? "",
      assignee_name: body.assignee?.trim().slice(0, 120) ?? "",
      token,
    });
    if (completed.error) return Response.json({ message: completed.error.message }, { status: 400 });
    return Response.json({ ok: true, message: "Request completed. It is saved in the member's history." });
  }
  if (body?.action === "removals_confirm") {
    const price = Number(String(body.price ?? "").replace(/[^0-9.]/g, ""));
    const pricePence = Math.round(price * 100);
    const driverId = body.driverId?.trim() ?? "";
    let driverName = body.driverName?.trim().slice(0, 120) ?? "";
    let driverPhone = body.driverPhone?.trim().slice(0, 40) ?? "";
    if (!Number.isFinite(price) || pricePence < 100) return Response.json({ message: "Enter the price in pounds." }, { status: 400 });
    const current = await supabase.from("service_requests").select("id, kind, user_id, email, details, status").eq("id", id).maybeSingle();
    if (current.error || !current.data || current.data.kind !== "removals") return Response.json({ message: "That removals request could not be found." }, { status: 404 });
    if (current.data.status === "paid" || current.data.status === "completed" || current.data.status === "closed") return Response.json({ message: "This removals request can no longer be confirmed." }, { status: 400 });
    if (!driverId) return Response.json({ message: "Choose an approved driver partner so they can receive the member details after payment." }, { status: 400 });
    const driver = await supabase.from("profiles").select("id, first_name, last_name, phone, account_type, partner_role, verification_status").eq("id", driverId).maybeSingle();
    if (driver.error || !driver.data || driver.data.account_type !== "partner" || driver.data.verification_status !== "approved") return Response.json({ message: "Choose an approved driver." }, { status: 400 });
    driverName = [driver.data.first_name, driver.data.last_name].filter(Boolean).join(" ") || driverName;
    driverPhone = driver.data.phone || driverPhone;
    if (driverName.length < 2 || driverPhone.length < 5) return Response.json({ message: "Add the driver name and phone number." }, { status: 400 });
    const details = current.data.details && typeof current.data.details === "object" && !Array.isArray(current.data.details) ? current.data.details as Record<string, unknown> : {};
    const updated = await supabase.from("service_requests").update({
      status: "awaiting_payment",
      details: { ...details, pricePence: String(pricePence), price: `£${(pricePence / 100).toFixed(2)}`, driverId, driverName, driverPhone },
      replied_at: new Date().toISOString(),
    }).eq("id", id).select("id").maybeSingle();
    if (updated.error || !updated.data) return Response.json({ message: updated.error?.message || "That removals request could not be confirmed." }, { status: 400 });
    if (current.data.user_id) {
      await saveAccountNotice(supabase, {
        accountId: current.data.user_id,
        title: "Removals request confirmed",
        body: `Your removals request is confirmed. Pay £${(pricePence / 100).toFixed(2)} to get the driver contact.`,
        category: "System Update",
        href: "/removals",
      });
    }
    if (current.data.email) await sendPartnerMail(current.data.email, "Removals request confirmed", `Your removals request is confirmed. Pay £${(pricePence / 100).toFixed(2)} to get the driver contact.`);
    return Response.json({ ok: true, message: "Request confirmed. The member can pay now." });
  }
  if (body?.action === "assign") {
    const assignee = body.assignee?.trim().slice(0, 120) ?? "";
    const assigned = await supabase.from("service_requests").update({ assignee }).eq("id", id).not("status", "in", "(closed,completed,cancelled)");
    if (assigned.error) return Response.json({ message: assigned.error.message }, { status: 400 });
    return Response.json({ ok: true, message: assignee ? `Assigned to ${assignee}.` : "Assignment cleared." });
  }
  if (body?.action === "status") {
    const next = body.status ?? "";
    if (!["submitted", "in_progress", "replied"].includes(next)) return Response.json({ message: "Choose a valid status." }, { status: 400 });
    const updated = await supabase.from("service_requests").update({ status: next }).eq("id", id).not("status", "in", "(closed,completed,cancelled)").select("user_id, kind").maybeSingle();
    if (updated.error) return Response.json({ message: updated.error.message }, { status: 400 });
    if (updated.data?.user_id) {
      await saveAccountNotice(supabase, {
        accountId: updated.data.user_id,
        title: updated.data.kind === "support" ? "Ticket status updated" : "Request status updated",
        body: `Your ${updated.data.kind === "support" ? "support ticket" : "request"} is now ${next.replace("_", " ")}.`,
        category: updated.data.kind === "support" ? "Help Centre" : "",
        href: updated.data.kind === "support" ? "/dashboard/support" : "/dashboard/bookings",
      });
    }
    return Response.json({ ok: true, message: "Status updated." });
  }
  if (!reply) return Response.json({ message: "Write a message before sending it." }, { status: 400 });
  const replied = await supabase.rpc("send_request_message", { request_id: id, message: reply, token, author_name: adminName });
  if (replied.error) return Response.json({ message: replied.error.message }, { status: 400 });
  const email = typeof replied.data === "string" ? replied.data : "";
  if (email) await sendPartnerMail(email, "SettlingIN replied to your request", `${adminName}: ${reply}\n\nOpen My bookings in your account to read the chat.`);
  const requestRow = await supabase.from("service_requests").select("user_id, kind").eq("id", id).maybeSingle();
  if (requestRow.data?.user_id) {
    await saveAccountNotice(supabase, {
      accountId: requestRow.data.user_id,
      title: requestRow.data.kind === "support" ? "Support reply received" : "Request reply received",
      body: reply.slice(0, 400),
      category: requestRow.data.kind === "support" ? "Help Centre" : "",
      href: requestRow.data.kind === "support" ? "/dashboard/support" : "/dashboard/bookings",
    });
  }
  return Response.json({ ok: true, message: "Reply sent. The user can see it in their account." });
}

export type { ServiceKind };
