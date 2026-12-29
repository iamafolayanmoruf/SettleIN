import { isPlatformAdminEmail } from "@/lib/admin/access";
import { roleById } from "@/lib/admin/roles-store";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";
import { notifyAdmins } from "./notify";

export type DeskData = {
  notifications: { id: string; kind: string; title: string; body: string; href: string; read: boolean; createdAt: string }[];
  broadcasts: { id: string; audience: string; filter: string; subject: string; body: string; scheduledFor: string; sentAt: string; sentCount: number; createdAt: string }[];
  reports: { id: string; kind: string; reporterName: string; reporterEmail: string; reportedName: string; description: string; evidenceUrl: string; priority: string; assignee: string; status: string; reply: string; createdAt: string }[];
  tickets: { id: string; name: string; email: string; topic: string; status: string; priority: string; assignee: string; createdAt: string; updatedAt: string; firstResponseAt: string; resolvedAt: string; messages: { id: string; author: string; body: string; internal: boolean; createdAt: string }[] }[];
  staff: { email: string; fullName: string; role: string; title: string; department: string; phone: string; status: string; createdAt: string }[];
  audit: { id: string; at: string; admin: string; role: string; action: string; target: string; previous: string; next: string; ip: string; device: string; status: string; archived: boolean }[];
};

export async function loadDesk(): Promise<DeskData> {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  const empty: DeskData = { notifications: [], broadcasts: [], reports: [], tickets: [], staff: [], audit: [] };
  if (!admin) return empty;
  await sendDueBroadcasts(admin);
  const [notifications, broadcasts, reports, tickets, messages, staff, audit] = await Promise.all([
    admin.from("admin_notifications").select("*").order("created_at", { ascending: false }).limit(40),
    admin.from("broadcasts").select("*").order("created_at", { ascending: false }).limit(40),
    admin.from("reports").select("*").order("created_at", { ascending: false }).limit(80),
    admin.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(80),
    admin.from("support_messages").select("*").order("created_at", { ascending: true }).limit(400),
    admin.from("admin_staff").select("*").order("created_at", { ascending: false }),
    admin.from("admin_audit").select("*").order("at", { ascending: false }).limit(200),
  ]);
  const byTicket = new Map<string, DeskData["tickets"][number]["messages"]>();
  for (const row of messages.data ?? []) {
    const list = byTicket.get(row.ticket_id) ?? [];
    list.push({ id: row.id, author: row.author, body: row.body, internal: row.internal === true, createdAt: row.created_at });
    byTicket.set(row.ticket_id, list);
  }
  return {
    notifications: (notifications.data ?? []).map((row) => ({ id: row.id, kind: row.kind, title: row.title, body: row.body, href: row.href, read: row.read === true, createdAt: row.created_at })),
    broadcasts: (broadcasts.data ?? []).map((row) => ({ id: row.id, audience: row.audience, filter: row.filter, subject: row.subject, body: row.body, scheduledFor: row.scheduled_for ?? "", sentAt: row.sent_at ?? "", sentCount: row.sent_count ?? 0, createdAt: row.created_at })),
    reports: (reports.data ?? []).map((row) => ({ id: row.id, kind: row.kind, reporterName: row.reporter_name, reporterEmail: row.reporter_email, reportedName: row.reported_name, description: row.description, evidenceUrl: row.evidence_url, priority: row.priority, assignee: row.assignee, status: row.status, reply: row.reply, createdAt: row.created_at })),
    tickets: (tickets.data ?? []).map((row) => ({ id: row.id, name: row.name, email: row.email, topic: row.topic, status: row.status, priority: row.priority, assignee: row.assignee, createdAt: row.created_at, updatedAt: row.updated_at, firstResponseAt: row.first_response_at ?? "", resolvedAt: row.resolved_at ?? "", messages: byTicket.get(row.id) ?? [] })),
    staff: (staff.data ?? []).map((row) => ({ email: row.email, fullName: row.full_name, role: row.role, title: row.title, department: row.department, phone: row.phone, status: row.status, createdAt: row.created_at })),
    audit: (audit.data ?? []).filter((row) => row.archived !== true).map((row) => ({ id: row.id, at: row.at, admin: row.admin_name, role: row.admin_role ?? "", action: row.action, target: row.target, previous: row.previous_value, next: row.next_value, ip: row.ip, device: row.device, status: row.status, archived: row.archived === true })),
  };
}

export async function openSupportTicket(input: { name: string; email: string; topic: string; message: string }) {
  const admin = createServiceClient();
  if (!admin) {
    const supabase = await createSupabaseServer();
    const { data } = await supabase?.rpc("open_support_ticket", {
      sender_name: input.name,
      sender_email: input.email,
      topic: input.topic,
      message: input.message,
    }) ?? { data: null };
    return typeof data === "string" ? data : null;
  }
  const { data, error } = await admin.from("support_tickets").insert({ name: input.name, email: input.email, topic: input.topic }).select("id").single();
  if (error || !data) return null;
  await admin.from("support_messages").insert({ ticket_id: data.id, author: input.email, body: input.message, internal: false });
  await notifyAdmins({ kind: "support", title: `Support: ${input.topic}`, body: input.message, href: "/admin/support" });
  return data.id as string;
}

export async function openReport(input: { kind: string; reporterName: string; reporterEmail: string; reportedName: string; description: string; evidenceUrl?: string }) {
  const admin = createServiceClient();
  if (!admin) {
    const supabase = await createSupabaseServer();
    const { error } = await supabase?.rpc("open_report", {
      kind: input.kind,
      reporter_name: input.reporterName,
      reporter_email: input.reporterEmail,
      reported_name: input.reportedName,
      description: input.description,
      evidence_url: input.evidenceUrl ?? "",
    }) ?? { error: { message: "unavailable" } };
    return error ? null : true;
  }
  const { error } = await admin.from("reports").insert({
    kind: input.kind,
    reporter_name: input.reporterName,
    reporter_email: input.reporterEmail,
    reported_name: input.reportedName,
    description: input.description,
    evidence_url: input.evidenceUrl ?? "",
  });
  if (error) return null;
  await notifyAdmins({ kind: "report", title: `Report: ${input.kind}`, body: input.description, href: "/admin/reports" });
  return true;
}

type Client = NonNullable<ReturnType<typeof createServiceClient>>;

export async function sendDueBroadcasts(admin: Client) {
  const { data } = await admin.from("broadcasts").select("*").is("sent_at", null).limit(20);
  const now = Date.now();
  for (const row of data ?? []) {
    if (row.scheduled_for && new Date(row.scheduled_for).getTime() > now) continue;
    const count = await deliverBroadcast(admin, row);
    await admin.from("broadcasts").update({ sent_at: new Date().toISOString(), sent_count: count }).eq("id", row.id);
  }
}

async function deliverBroadcast(admin: Client, row: { id: string; audience: string; filter: string; subject: string; body: string }) {
  if (row.audience === "admins") {
    await notifyAdmins({ kind: "broadcast", title: row.subject, body: row.body, href: "/admin/messages" });
    return 1;
  }
  const { data: profiles } = await admin.from("profiles").select("id, account_type, partner_role, city, postcode, country_iso");
  const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const emails = new Map((users?.users ?? []).map((user) => [user.id, user.email?.toLowerCase() ?? ""]));
  const filter = row.filter.trim().toLowerCase();
  const matched = (profiles ?? []).filter((profile) => {
    const email = emails.get(profile.id) ?? "";
    if (row.audience === "everyone") return true;
    if (row.audience === "users") return profile.account_type !== "partner";
    if (row.audience === "partners") return profile.account_type === "partner";
    if (row.audience === "person") return email === filter;
    if (row.audience === "category") return profile.account_type === "partner" && String(profile.partner_role).toLowerCase() === filter;
    if (row.audience === "city") return String(profile.city).toLowerCase() === filter;
    if (row.audience === "postcode") return String(profile.postcode).toLowerCase().startsWith(filter);
    if (row.audience === "country") return String(profile.country_iso).toLowerCase() === filter;
    if (row.audience === "group") return filter.split(",").map((item) => item.trim()).includes(email);
    return false;
  });
  if (matched.length === 0) return 0;
  await admin.from("account_notices").insert(matched.map((profile) => ({ account_id: profile.id, channel: "in_app", subject: row.subject, body: row.body, category: "System Update", href: "/dashboard/notifications" })));
  return matched.length;
}

export async function staffByEmail(email: string) {
  const admin = createServiceClient() ?? (await createSupabaseServer());
  const normalised = email.trim().toLowerCase();
  if (!admin || !normalised) return null;
  const { data } = await admin.from("admin_staff").select("email, full_name, role, title, department, phone, status").eq("email", normalised).maybeSingle();
  if (!data) return null;
  return { email: data.email as string, fullName: data.full_name as string, role: data.role as string, title: data.title as string, department: data.department as string, phone: data.phone as string, status: data.status as string };
}

export async function saveStaff(input: { email: string; fullName: string; role: string; title: string; department: string; phone: string }, actor: { email: string; super: boolean }) {
  if (!actor.super) return "Only a super admin can change roles.";
  const admin = createServiceClient() ?? (await createSupabaseServer());
  if (!admin) return "Sign in with the owner account, then save the role again.";
  const email = input.email.trim().toLowerCase();
  if (!email.includes("@")) return "Enter the admin's email address.";
  if (!(await roleById(input.role))) return "Choose a role that exists.";
  if (isPlatformAdminEmail(email) && input.role !== "super") return "The owner account stays Super Admin.";
  if (email === actor.email.trim().toLowerCase() && !isPlatformAdminEmail(email)) return "You cannot change your own admin role.";
  const { error } = await admin.from("admin_staff").upsert({
    email,
    full_name: input.fullName.slice(0, 80),
    role: input.role,
    title: input.title.slice(0, 80),
    department: input.department.slice(0, 80),
    phone: input.phone.slice(0, 40),
    status: "active",
  });
  return error ? "The role could not be saved. Sign in with the owner account and try again." : "";
}
