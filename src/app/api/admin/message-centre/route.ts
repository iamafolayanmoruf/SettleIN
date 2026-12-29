import { requirePermission } from "@/lib/admin/permissions";
import { writeAudit, clientIp } from "@/lib/admin/audit";
import { sendSettlingInMail } from "@/lib/mail/send";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const gate = await requirePermission(["broadcasts", "users", "partners"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as {
    subject?: string;
    message?: string;
    audience?: string;
    status?: string;
    city?: string;
    serviceCategory?: string;
    verification?: string;
    email?: boolean;
  } | null;
  const subject = body?.subject?.trim().slice(0, 140) ?? "";
  const message = body?.message?.trim().slice(0, 2000) ?? "";
  const audience = body?.audience ?? "users";
  if (!subject || !message) return Response.json({ message: "Add a subject and a message." }, { status: 400 });
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });

  const { data: profiles, error } = await admin.from("profiles").select("id, account_type, account_status, city, partner_role, verification_status, partner_verified, member_verified");
  if (error) return Response.json({ message: "Recipients could not be loaded." }, { status: 500 });
  const city = body?.city?.trim().toLowerCase() ?? "";
  const category = body?.serviceCategory?.trim().toLowerCase() ?? "";
  const status = body?.status?.trim().toLowerCase() ?? "";
  const verification = body?.verification?.trim().toLowerCase() ?? "";
  const matchesFilters = (profile: { account_status?: unknown; city?: unknown; partner_role?: unknown; verification_status?: unknown; partner_verified?: unknown; member_verified?: unknown }) => {
    if (status && status !== "all" && String(profile.account_status || "active") !== status) return false;
    if (city && String(profile.city || "").toLowerCase() !== city) return false;
    if (category && String(profile.partner_role || "").toLowerCase() !== category) return false;
    if (verification === "verified" && !(profile.partner_verified === true || profile.member_verified === true)) return false;
    if (verification === "unverified" && (profile.partner_verified === true || profile.member_verified === true)) return false;
    if (verification && verification !== "all" && verification !== "verified" && verification !== "unverified" && String(profile.verification_status || "") !== verification) return false;
    return true;
  };
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  let adminIds = (profiles ?? []).filter((profile) => {
    if (audience === "users" && profile.account_type === "partner") return false;
    if (audience === "partners" && profile.account_type !== "partner") return false;
    if (audience === "admins") return false;
    return matchesFilters(profile);
  }).map((profile) => profile.id);
  if (audience === "admins") {
    const staff = await admin.from("admin_staff").select("email").eq("status", "active");
    const emails = new Set((staff.data ?? []).map((row) => String(row.email).toLowerCase()));
    const service = createServiceClient();
    const users = service ? await service.auth.admin.listUsers({ page: 1, perPage: 200 }) : null;
    adminIds = (users?.data.users ?? []).filter((user) => {
      if (!emails.has(user.email?.toLowerCase() ?? "")) return false;
      const profile = profileById.get(user.id);
      if (!profile) return !city && !category && (!verification || verification === "all") && (!status || status === "all");
      return matchesFilters(profile);
    }).map((user) => user.id);
  }

  if (adminIds.length) {
    const saved = await admin.from("account_notices").insert(adminIds.map((id) => ({
      account_id: id,
      channel: "in_app",
      subject,
      body: message,
      category: "System Update",
      href: "/dashboard/notifications",
    })));
    if (saved.error) return Response.json({ message: saved.error.message }, { status: 500 });
  }

  let emailed = 0;
  if (body?.email && createServiceClient()) {
    const users = await createServiceClient()!.auth.admin.listUsers({ page: 1, perPage: 200 });
    const byId = new Map(users.data.users.map((user) => [user.id, user.email ?? ""]));
    for (const id of adminIds) {
      const to = byId.get(id);
      if (!to) continue;
      const sent = await sendSettlingInMail({ to, subject, html: `<p>${message}</p>`, text: message });
      if (sent.sent) emailed += 1;
    }
  }

  await writeAudit({ admin: gate.access.email || "admin", action: "message-centre", target: audience, ip: clientIp(request), status: "ok" });
  return Response.json({ message: `Message sent to ${adminIds.length} account${adminIds.length === 1 ? "" : "s"}.${body?.email ? ` Email sent to ${emailed}.` : ""}`, count: adminIds.length });
}
