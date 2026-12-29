import { isPlatformAdminEmail } from "@/lib/admin/access";
import { clientIp, writeAudit } from "@/lib/admin/audit";
import { loadDesk, openReport, saveStaff, type DeskData } from "@/lib/admin/desk";
import { saveAccountNotice } from "@/lib/notifications/save";
import { adminAccess, grantsFor } from "@/lib/admin/permissions";
import { roleById } from "@/lib/admin/roles-store";
import { passwordResetRedirect } from "@/lib/auth/public-url";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const access = await adminAccess();
  if (!access.admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  const desk = visibleDesk(await loadDesk(), access.permissions);
  return NextResponse.json({ desk, access });
}

function visibleDesk(desk: DeskData, allowed: string[]) {
  return {
    ...desk,
    staff: allowed.includes("roles") ? desk.staff : [],
    audit: allowed.includes("audit") ? desk.audit : [],
    broadcasts: allowed.includes("broadcasts") ? desk.broadcasts : [],
    reports: allowed.includes("reports") ? desk.reports : [],
    tickets: allowed.includes("support") ? desk.tickets : [],
  };
}

export async function POST(request: Request) {
  const access = await adminAccess();
  if (!access.admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { action?: string; [key: string]: unknown } | null;
  const action = body?.action ?? "";
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  const ip = clientIp(request);

  if (action === "read") {
    await admin.from("admin_notifications").update({ read: true }).eq("read", false);
    return NextResponse.json({ message: "Notifications marked read." });
  }

  if (action === "broadcast") {
    if (!access.permissions.includes("broadcasts")) return NextResponse.json({ message: "You cannot send announcements." }, { status: 403 });
    const subject = String(body?.subject ?? "").trim().slice(0, 140);
    const message = String(body?.message ?? "").trim().slice(0, 2000);
    const audience = String(body?.audience ?? "users");
    const filter = String(body?.filter ?? "").trim().slice(0, 200);
    const when = String(body?.scheduledFor ?? "").trim();
    if (!subject || !message) return NextResponse.json({ message: "Add a subject and a message." }, { status: 400 });
    const { error } = await admin.from("broadcasts").insert({ audience, filter, subject, body: message, scheduled_for: when || null });
    await writeAudit({ admin: access.email || "super-admin", action: "broadcast", target: audience, ip, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The announcement could not be saved." }, { status: 500 });
    return NextResponse.json({ message: when ? "Announcement scheduled. It sends the next time this desk is opened after that time." : "Announcement queued. In-app notices are saved. Email and push are not connected, so they were not sent." });
  }

  if (action === "report") {
    if (!access.permissions.includes("reports")) return NextResponse.json({ message: "You cannot update reports." }, { status: 403 });
    const id = String(body?.id ?? "");
    const status = String(body?.status ?? "new");
    const { error } = await admin.from("reports").update({
      status,
      priority: String(body?.priority ?? "normal"),
      assignee: String(body?.assignee ?? "").slice(0, 80),
      reply: String(body?.reply ?? "").slice(0, 2000),
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    await writeAudit({ admin: access.email || "super-admin", action: "update-report", target: id, ip, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The report could not be updated." }, { status: 500 });
    return NextResponse.json({ message: "Report updated." });
  }

  if (action === "ticket") {
    if (!access.permissions.includes("support")) return NextResponse.json({ message: "You cannot update tickets." }, { status: 403 });
    const id = String(body?.id ?? "");
    const reply = String(body?.reply ?? "").trim().slice(0, 2000);
    const note = String(body?.note ?? "").trim().slice(0, 2000);
    const status = String(body?.status ?? "open");
    const now = new Date().toISOString();
    if (reply) await admin.from("support_messages").insert({ ticket_id: id, author: access.email || "admin", body: reply, internal: false });
    if (note) await admin.from("support_messages").insert({ ticket_id: id, author: access.email || "admin", body: note, internal: true });
    const patch: Record<string, string | null> = {
      status,
      priority: String(body?.priority ?? "normal"),
      assignee: String(body?.assignee ?? "").slice(0, 80),
      updated_at: now,
      resolved_at: status === "resolved" ? now : null,
    };
    if (reply) {
      const existing = await admin.from("support_tickets").select("first_response_at").eq("id", id).maybeSingle();
      if (!existing.data?.first_response_at) patch.first_response_at = now;
    }
    const { error } = await admin.from("support_tickets").update(patch).eq("id", id);
    await writeAudit({ admin: access.email || "super-admin", action: "update-ticket", target: id, ip, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The ticket could not be updated." }, { status: 500 });
    const ticket = await admin.from("support_tickets").select("email").eq("id", id).maybeSingle();
    const ticketEmail = String(ticket.data?.email || "").trim().toLowerCase();
    if (ticketEmail) {
      const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      const accountId = users?.users.find((user) => user.email?.toLowerCase() === ticketEmail)?.id;
      if (accountId) {
        await saveAccountNotice(admin, {
          accountId,
          title: status === "resolved" ? "Ticket resolved" : reply ? "Support reply received" : "Ticket status updated",
          body: reply || `Your support ticket is now ${status}.`,
          category: "Help Centre",
          href: "/dashboard/support",
        });
      }
    }
    return NextResponse.json({ message: "Ticket updated. The reply is stored on the ticket. Email delivery is not connected." });
  }

  if (action === "merge-ticket") {
    if (!access.permissions.includes("support")) return NextResponse.json({ message: "You cannot merge tickets." }, { status: 403 });
    const id = String(body?.id ?? "");
    const into = String(body?.into ?? "");
    if (!id || !into || id === into) return NextResponse.json({ message: "Choose two different tickets." }, { status: 400 });
    await admin.from("support_messages").update({ ticket_id: into }).eq("ticket_id", id);
    await admin.from("support_tickets").update({ status: "merged", updated_at: new Date().toISOString() }).eq("id", id);
    await writeAudit({ admin: access.email || "super-admin", action: "merge-ticket", target: `${id} -> ${into}`, ip, status: "ok" });
    return NextResponse.json({ message: "Ticket merged." });
  }

  if (action === "staff") {
    if (!access.super) return NextResponse.json({ message: "Only a super admin can change roles." }, { status: 403 });
    const message = await saveStaff({
      email: String(body?.email ?? ""),
      fullName: String(body?.fullName ?? ""),
      role: (await roleById(String(body?.role ?? "")))?.id ?? "readonly",
      title: String(body?.title ?? ""),
      department: String(body?.department ?? ""),
      phone: String(body?.phone ?? ""),
    }, access);
    if (message) return NextResponse.json({ message }, { status: 400 });
    await writeAudit({ admin: access.email || "super-admin", action: "save-admin", target: String(body?.email ?? ""), ip, status: "ok" });
    return NextResponse.json({ message: `Admin saved with ${grantsFor(String(body?.role)).length} permissions. They sign in with their existing SettlingIN password.` });
  }

  if (action === "staff-status") {
    if (!access.super) return NextResponse.json({ message: "Only the super admin can change an admin account." }, { status: 403 });
    const email = String(body?.email ?? "").trim().toLowerCase();
    const status = String(body?.status ?? "");
    if (isPlatformAdminEmail(email)) return NextResponse.json({ message: "The owner account stays Super Admin." }, { status: 400 });
    if (email === access.email) return NextResponse.json({ message: "You cannot change your own admin role." }, { status: 400 });
    if (status === "deleted") {
      const { error } = await admin.from("admin_staff").delete().eq("email", email);
      await writeAudit({ admin: access.email, action: "delete-admin", target: email, ip, status: error ? "blocked" : "ok" });
      if (error) return NextResponse.json({ message: "The admin could not be removed." }, { status: 500 });
      return NextResponse.json({ message: "Admin removed." });
    }
    const { error } = await admin.from("admin_staff").update({ status }).eq("email", email);
    await writeAudit({ admin: access.email, action: status === "active" ? "reactivate-admin" : "suspend-admin", target: email, ip, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The admin could not be updated." }, { status: 500 });
    return NextResponse.json({ message: status === "active" ? "Admin reactivated." : "Admin suspended." });
  }

  if (action === "reset-admin") {
    if (!access.super) return NextResponse.json({ message: "Only the super admin can reset an admin password." }, { status: 403 });
    const email = String(body?.email ?? "").trim().toLowerCase();
    const { error } = await admin.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
    await writeAudit({ admin: access.email, action: "reset-admin-password", target: email, ip, status: error ? "blocked" : "ok" });
    if (error) return NextResponse.json({ message: "The reset email could not be sent." }, { status: 500 });
    return NextResponse.json({ message: "Password reset email requested. The link is not shown here." });
  }

  if (action === "archive-audit") {
    if (!access.super) return NextResponse.json({ message: "Only the super admin can archive audit records." }, { status: 403 });
    const id = String(body?.id ?? "");
    const { error } = await admin.rpc("archive_admin_audit", { target: id, actor: access.email || "super-admin" });
    if (error) return NextResponse.json({ message: "The audit record could not be archived." }, { status: 500 });
    return NextResponse.json({ message: "Audit record archived. The archive action is itself logged." });
  }

  if (action === "report-intake") {
    const saved = await openReport({
      kind: String(body?.kind ?? "technical"),
      reporterName: String(body?.reporterName ?? ""),
      reporterEmail: String(body?.reporterEmail ?? ""),
      reportedName: String(body?.reportedName ?? ""),
      description: String(body?.description ?? ""),
      evidenceUrl: String(body?.evidenceUrl ?? ""),
    });
    if (!saved) return NextResponse.json({ message: "The report could not be saved." }, { status: 500 });
    return NextResponse.json({ message: "Report filed." });
  }

  return NextResponse.json({ message: "That action is not available." }, { status: 400 });
}
