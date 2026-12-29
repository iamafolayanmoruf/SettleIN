import { isPlatformAdminEmail } from "@/lib/admin/access";
import { sendPartnerMail } from "@/lib/partner/mail";
import { clientDevice, clientIp, writeAudit } from "@/lib/admin/audit";
import { hasPermission, requirePermission } from "@/lib/admin/permissions";
import { passwordResetRedirect } from "@/lib/auth/public-url";
import { createSupabaseServer, createServiceClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const textFields = new Set([
  "first_name", "other_name", "last_name", "phone", "city", "area", "postcode", "address_line", "nationality", "occupation",
  "business_name", "trading_name", "company_number", "vat_number", "website", "description", "social_links",
  "services_offered", "pricing_notes", "availability", "working_hours", "cities_covered", "areas_covered", "postcodes_covered",
  "assigned_agent", "account_manager", "referral_source", "emergency_contact", "avatar_url", "logo_url", "disabled_services", "partner_role",
]);

const flags = new Set(["phone_verified", "ai_disabled", "suspicious", "featured", "hidden_from_search"]);

export async function POST(request: Request) {
  const gate = await requirePermission(["users", "partners"]);
  if (gate.error) return NextResponse.json({ message: gate.error.message }, { status: gate.error.status });
  const body = (await request.json().catch(() => null)) as {
    action?: string;
    userId?: string;
    email?: string;
    fields?: Record<string, string | boolean>;
    note?: { id?: string; body?: string; tags?: string; followUp?: string };
    document?: { id?: string; kind?: string; fileName?: string; fileUrl?: string; status?: string; reviewNote?: string };
    notice?: { subject?: string; body?: string };
  } | null;
  const action = body?.action ?? "";
  const userId = body?.userId ?? "";
  const email = body?.email?.trim().toLowerCase() ?? "";
  if (!userId || !action) return NextResponse.json({ message: "Choose an account and an action." }, { status: 400 });
  const admin = createServiceClient();
  const session = await createSupabaseServer();
  const db = admin ?? session;
  if (!db) return NextResponse.json({ message: "The admin session has expired." }, { status: 401 });
  const kind = await db.from("profiles").select("account_type").eq("id", userId).maybeSingle();
  const partnerAccount = kind.data?.account_type === "partner";
  if (partnerAccount && !gate.access.permissions.includes("partners")) return NextResponse.json({ message: "Your role cannot change partner accounts." }, { status: 403 });
  if (!partnerAccount && !gate.access.permissions.includes("users")) return NextResponse.json({ message: "Your role cannot change member accounts." }, { status: 403 });
  const actor = await actorEmail();
  const ip = clientIp(request);
  const device = clientDevice(request);
  const needed: Record<string, string> = {
    save: partnerAccount ? "partners.view" : "users.edit",
    email: "users.change_email",
    suspend: partnerAccount ? "partners.suspend" : "users.suspend",
    ban: partnerAccount ? "partners.ban" : "users.ban",
    activate: partnerAccount ? "partners.suspend" : "users.suspend",
    "reset-password": "users.reset_password",
    delete: "users.delete",
    "verify-member": "partners.badge",
    "remove-member-badge": "partners.badge",
  };
  if (needed[action] && !gate.access.super && !hasPermission(gate.access.permissions, needed[action])) {
    return NextResponse.json({ message: "Your role cannot do that." }, { status: 403 });
  }
  const protectedAccount = isPlatformAdminEmail(email);

  async function audit(name: string, previous: string, next: string, status: "ok" | "blocked" = "ok") {
    await writeAudit({ admin: actor, role: gate.access.roleLabel, action: name, target: email || userId, ip, device, status });
    void previous;
    void next;
  }

  if ((action === "suspend" || action === "ban" || action === "delete" || action === "impersonate") && protectedAccount) {
    await audit(action, "", "blocked for the owner account", "blocked");
    return NextResponse.json({ message: "The owner account cannot be suspended, banned, deleted, or impersonated." }, { status: 400 });
  }

  if (action === "save") {
    const patch: Record<string, string | boolean | number | null> = {};
    for (const [key, value] of Object.entries(body?.fields ?? {})) {
      if (textFields.has(key) && typeof value === "string") patch[key] = value.trim().slice(0, 2000);
      if (flags.has(key)) patch[key] = value === true || value === "true";
      if (key === "date_of_birth" && typeof value === "string") patch.date_of_birth = value.trim() || null;
      if (key === "commission_percent" && typeof value === "string") patch.commission_percent = value.trim() ? Number(value) : null;
      if (key === "verification_status" && typeof value === "string" && ["not_submitted", "draft", "in_progress", "pending", "approved", "rejected", "more_info", "expired"].includes(value)) patch.verification_status = value;
    }
    if (typeof patch.commission_percent === "number" && Number.isNaN(patch.commission_percent)) {
      return NextResponse.json({ message: "Enter a commission percentage, or leave it blank." }, { status: 400 });
    }
    const { error } = await db.from("profiles").update(patch).eq("id", userId);
    await audit("edit-account", "", Object.keys(patch).join(", "), error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The account details could not be saved." }, { status: 500 });
    return NextResponse.json({ message: "Account details saved." });
  }

  if (action === "email") {
    const next = typeof body?.fields?.email === "string" ? body.fields.email.trim().toLowerCase() : "";
    if (!next.includes("@")) return NextResponse.json({ message: "Enter a valid email address." }, { status: 400 });
    if (!admin) return NextResponse.json({ message: "Email changes need the Supabase service role on the server." }, { status: 503 });
    const { error } = await admin.auth.admin.updateUserById(userId, { email: next, email_confirm: true });
    await audit("change-email", email, next, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The email address could not be changed." }, { status: 500 });
    return NextResponse.json({ message: "Email address updated and marked confirmed." });
  }

  if (action === "verify-email") {
    if (!admin) return NextResponse.json({ message: "Marking an email confirmed needs the Supabase service role on the server." }, { status: 503 });
    const { error } = await admin.auth.admin.updateUserById(userId, { email_confirm: true });
    await audit("verify-email", "unconfirmed", "confirmed", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The email could not be marked confirmed." }, { status: 500 });
    return NextResponse.json({ message: "Email marked as confirmed." });
  }

  if (action === "verify-member" || action === "remove-member-badge") {
    const verified = action === "verify-member";
    const { error } = await db.from("profiles").update({
      member_verified: verified,
      member_verified_at: verified ? new Date().toISOString() : null,
      member_verified_by: verified ? actor : "",
    }).eq("id", userId);
    await audit(action, verified ? "unverified" : "verified", verified ? "verified" : "unverified", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The verification badge could not be updated." }, { status: 500 });
    return NextResponse.json({ message: verified ? "Verification badge granted." : "Verification badge removed." });
  }

  if (action === "verify-phone") {
    const { error } = await db.from("profiles").update({ phone_verified: true }).eq("id", userId);
    await audit("verify-phone", "unverified", "verified", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The phone could not be marked verified." }, { status: 500 });
    return NextResponse.json({ message: "Phone marked as verified. This is an admin confirmation, not a text-message check." });
  }

  if (action === "suspend" || action === "ban" || action === "activate") {
    const status = action === "activate" ? "active" : action === "ban" ? "banned" : "suspended";
    const ban = status === "active" ? "none" : "876000h";
    const profile = await db.from("profiles").update({ account_status: status }).eq("id", userId);
    const authUpdate = admin ? await admin.auth.admin.updateUserById(userId, { ban_duration: ban }) : { error: null };
    const error = profile.error || authUpdate.error;
    await audit(action, "", status, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The account status could not be changed." }, { status: 500 });
    return NextResponse.json({ message: status === "active" ? "Account reactivated." : status === "banned" ? "Account banned." : "Account suspended." });
  }

  if (action === "reset-password") {
    if (!email) return NextResponse.json({ message: "This account has no email address." }, { status: 400 });
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
    await audit("reset-password", "", "reset email requested", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The reset email could not be sent." }, { status: 500 });
    return NextResponse.json({ message: "A password reset email was requested. The link is not shown here." });
  }

  if (action === "end-sessions") {
    const ended = await endSessions(userId);
    await audit("end-sessions", "", ended ? "sessions ended" : "not accepted", ended ? "ok" : "blocked");
    if (!ended) return NextResponse.json({ message: "The sign-in service did not end the sessions. Suspending the account still blocks the next sign-in." }, { status: 502 });
    return NextResponse.json({ message: "Active sessions were ended." });
  }

  if (action === "delete") {
    if (!admin) return NextResponse.json({ message: "Deleting an account needs the Supabase service role on the server. Suspend still blocks the next sign-in." }, { status: 503 });
    const { error } = await admin.auth.admin.deleteUser(userId);
    await audit("delete-account", email, "deleted", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The account could not be deleted." }, { status: 500 });
    return NextResponse.json({ message: "Account deleted." });
  }

  if (action === "impersonate") {
    if (!email) return NextResponse.json({ message: "This account has no email address." }, { status: 400 });
    if (!admin) return NextResponse.json({ message: "Opening an account needs the Supabase service role on the server." }, { status: 503 });
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
    await audit("impersonate", "", "magic link issued", error ? "blocked" : "ok");
    const link = data.properties?.action_link;
    if (error || !link) return NextResponse.json({ message: "A sign-in link could not be created." }, { status: 500 });
    return NextResponse.json({ message: "Sign-in link created. Open it in a private window so this admin session stays signed in.", link });
  }

  if (action === "notice") {
    const subject = body?.notice?.subject?.trim().slice(0, 140) ?? "";
    const message = body?.notice?.body?.trim().slice(0, 2000) ?? "";
    if (!message) return NextResponse.json({ message: "Write the notice first." }, { status: 400 });
    const { error } = await db.from("account_notices").insert({ account_id: userId, channel: "in_app", subject, body: message, category: "System Update", href: "/dashboard/notifications" });
    await audit("send-notice", "", subject || message.slice(0, 80), error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The notice could not be saved." }, { status: 500 });
    return NextResponse.json({ message: "In-app notice saved on this account. Email and SMS are not connected, so nothing was sent outside the platform." });
  }

  if (action === "note") {
    const message = body?.note?.body?.trim().slice(0, 4000) ?? "";
    if (!message) return NextResponse.json({ message: "Write the note first." }, { status: 400 });
    const tags = body?.note?.tags?.trim().slice(0, 200) ?? "";
    const followUp = body?.note?.followUp?.trim().slice(0, 200) ?? "";
    const { error } = await db.from("admin_notes").insert({ account_id: userId, author: actor, body: message, tags, follow_up: followUp });
    await audit("add-note", "", tags, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The note could not be saved." }, { status: 500 });
    return NextResponse.json({ message: "Private note saved." });
  }

  if (action === "edit-note") {
    const id = body?.note?.id ?? "";
    const message = body?.note?.body?.trim().slice(0, 4000) ?? "";
    if (!id || !message) return NextResponse.json({ message: "Choose a note and keep some text." }, { status: 400 });
    const { error } = await db.from("admin_notes").update({
      body: message,
      tags: body?.note?.tags?.trim().slice(0, 200) ?? "",
      follow_up: body?.note?.followUp?.trim().slice(0, 200) ?? "",
      updated_at: new Date().toISOString(),
    }).eq("id", id).eq("account_id", userId);
    await audit("edit-note", id, "", error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The note could not be updated." }, { status: 500 });
    return NextResponse.json({ message: "Note updated." });
  }

  if (action === "document") {
    const kind = body?.document?.kind?.trim().slice(0, 80) ?? "";
    const fileUrl = body?.document?.fileUrl?.trim().slice(0, 1000) ?? "";
    if (!kind || !fileUrl.startsWith("https://")) return NextResponse.json({ message: "Choose a document type and an https link." }, { status: 400 });
    const { error } = await db.from("account_documents").insert({
      account_id: userId,
      kind,
      file_name: body?.document?.fileName?.trim().slice(0, 160) || kind,
      file_url: fileUrl,
      status: "pending",
    });
    await audit("add-document", "", kind, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The document could not be recorded." }, { status: 500 });
    return NextResponse.json({ message: "Document recorded." });
  }

  if (action === "review-document") {
    const id = body?.document?.id ?? "";
    const status = body?.document?.status ?? "";
    if (!id || !["pending", "approved", "rejected", "requested"].includes(status)) return NextResponse.json({ message: "Choose a document decision." }, { status: 400 });
    const { error } = await db.from("account_documents").update({
      status,
      review_note: body?.document?.reviewNote?.trim().slice(0, 500) ?? "",
      file_url: body?.document?.fileUrl?.trim().startsWith("https://") ? body.document.fileUrl.trim().slice(0, 1000) : undefined,
    }).eq("id", id).eq("account_id", userId);
    await audit("review-document", id, status, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The document could not be updated." }, { status: 500 });
    const kind = body?.document?.kind?.trim() || "Document";
    const note = body?.document?.reviewNote?.trim() ?? "";
    if (status === "approved") {
      await db.rpc("sync_partner_documents", { account: userId });
      const settled = await db.rpc("settle_partner_documents", { account: userId });
      const result = typeof settled.data === "string" ? settled.data : "";
      if (result.includes("@")) {
        await sendPartnerMail(result, "Verification complete", "Congratulations! Your verification has been successfully completed. Your SettlingIN Partner account is now fully verified, and you can start using your Partner Dashboard and receiving customer requests.");
        return NextResponse.json({ message: "Document approved and saved on the profile. Verification is complete." });
      }
      return NextResponse.json({ message: result === "pending" ? "Document approved and saved on the profile. The application is under review." : "Document approved and saved on the profile. Only the Support Team can open it." });
    }
    if (status === "requested" || status === "rejected") {
      const detail = status === "rejected" ? `${kind} was not accepted. ${note}` : `Please upload a new ${kind}. ${note}`;
      const opened = await db.rpc("open_additional_information", { account: userId, detail });
      const partnerEmail = typeof opened.data === "string" ? opened.data : "";
      if (partnerEmail) await sendPartnerMail(partnerEmail, "Additional Information Required", `Our verification team needs another document before verification can be complete.\n\n${detail}\n\nYou have 5 days to upload it.`);
      return NextResponse.json({ message: status === "rejected" ? "Document denied. The partner has 5 days to upload another." : "A new file was requested. The partner has 5 days." });
    }
    return NextResponse.json({ message: "Document updated." });
  }

  if (action === "request-document") {
    const kind = body?.document?.kind?.trim().slice(0, 80) ?? "";
    const note = body?.document?.reviewNote?.trim().slice(0, 500) ?? "";
    if (!kind) return NextResponse.json({ message: "Name the document you need." }, { status: 400 });
    const { error } = await db.from("account_documents").insert({ account_id: userId, kind, file_name: "", file_url: "", status: "requested", review_note: note });
    await audit("request-document", "", kind, error ? "blocked" : "ok");
    if (error) return NextResponse.json({ message: "The request could not be saved." }, { status: 500 });
    const opened = await db.rpc("open_additional_information", { account: userId, detail: `${kind}. ${note}`.trim() });
    const partnerEmail = typeof opened.data === "string" ? opened.data : "";
    if (partnerEmail) {
      await sendPartnerMail(partnerEmail, "Additional Information Required", `Our verification team has reviewed your application and requires additional information before your account can be approved.\n\nPlease upload: ${kind}. ${note}\n\nYou have 5 days to submit the requested documents.`);
      return NextResponse.json({ message: "Requested. The partner has 5 days, and it shows on their verification page." });
    }
    await db.from("account_notices").insert({ account_id: userId, channel: "in_app", subject: "SettlingIN needs another document", body: `${kind}. ${note} Open Verification and upload it.`.trim() });
    return NextResponse.json({ message: "Requested. It now shows on the partner verification page." });
  }

  await audit(action, "", "unknown action", "blocked");
  return NextResponse.json({ message: "That action is not available." }, { status: 400 });
}

async function actorEmail() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  return user?.email || "super-admin";
}

async function endSessions(userId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return false;
  const response = await fetch(`${url}/auth/v1/admin/users/${userId}/logout`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  return response.ok;
}
