"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { AccountDossier, AccountMessage } from "@/lib/admin/accounts";
import { adminWhen } from "@/lib/admin/format";

const inputClass = "min-h-11 rounded-2xl border border-border bg-background px-3 text-sm font-normal";

export function ExportAccount({ account }: { account: AccountDossier }) {
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(account, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `settlingin-account-${account.summary.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }
  return <button type="button" onClick={download} className="min-h-10 rounded-full border border-border px-4 text-sm font-semibold">Export data</button>;
}

export function AccountControls({ account }: { account: AccountDossier }) {
  const partner = account.summary.accountType === "partner";
  return (
    <div className="grid gap-4">
      <ProfileForm account={account} partner={partner} />
      <div className="grid gap-4 lg:grid-cols-2">
        <StatusControls account={account} />
        <SecurityControls account={account} />
      </div>
      <NoticeForm account={account} />
      {partner ? <PartnerFlags account={account} /> : <MemberFlags account={account} />}
    </div>
  );
}

export function NoteForm({ accountId }: { accountId: string }) {
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [followUp, setFollowUp] = useState("");
  return (
    <ActionForm
      title="Add a private note"
      action="note"
      userId={accountId}
      payload={{ note: { body, tags, followUp } }}
      confirm="Save this private note?"
      onDone={() => { setBody(""); setTags(""); setFollowUp(""); }}
    >
      <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={4} placeholder="Only admins can read this" className="rounded-2xl border border-border bg-background px-3 py-2 text-sm" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Tags, including a colleague name" className={inputClass} />
        <input value={followUp} onChange={(event) => setFollowUp(event.target.value)} placeholder="Follow-up" className={inputClass} />
      </div>
    </ActionForm>
  );
}

export function NoteEditor({ accountId, note }: { accountId: string; note: { id: string; body: string; tags: string; followUp: string } }) {
  const [body, setBody] = useState(note.body);
  const [tags, setTags] = useState(note.tags);
  const [followUp, setFollowUp] = useState(note.followUp);
  return (
    <ActionForm action="edit-note" userId={accountId} payload={{ note: { id: note.id, body, tags, followUp } }} confirm="Update this private note?" button="Save note">
      <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={3} className="rounded-2xl border border-border bg-background px-3 py-2 text-sm" />
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={tags} onChange={(event) => setTags(event.target.value)} className={inputClass} />
        <input value={followUp} onChange={(event) => setFollowUp(event.target.value)} className={inputClass} />
      </div>
    </ActionForm>
  );
}

export function DocumentForm({ accountId }: { accountId: string }) {
  const [kind, setKind] = useState("Passport / photo ID");
  const [fileName, setFileName] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  return (
    <ActionForm title="Record a document" action="document" userId={accountId} payload={{ document: { kind, fileName, fileUrl } }} confirm="Add this document to the account?" onDone={() => { setFileName(""); setFileUrl(""); }}>
      <p className="text-sm leading-6 text-muted">Members have not uploaded files into storage yet. Record an https link when a document arrives, then approve or reject it here.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <select value={kind} onChange={(event) => setKind(event.target.value)} className={inputClass}>
          {["Passport / photo ID", "Visa", "CV", "Supporting document", "Driving licence", "Right to work", "DBS certificate", "Proof of address", "Vehicle insurance", "MOT certificate", "V5C", "Professional certificate", "Vehicle photo"].map((item) => <option key={item}>{item}</option>)}
        </select>
        <input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="File name" className={inputClass} />
        <input value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} placeholder="https://…" className={inputClass} />
      </div>
    </ActionForm>
  );
}

export function RequestDocument({ accountId }: { accountId: string }) {
  const [kind, setKind] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  return (
    <ActionForm title="Request an additional document" action="request-document" userId={accountId} payload={{ document: { kind, reviewNote } }} confirm="Ask the partner to upload this document?" button="Request document" onDone={() => { setKind(""); setReviewNote(""); }}>
      <p className="text-sm leading-6 text-muted">Verification Complete changes to this document. The partner is notified, has 5 days, and uploads only this file.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={kind} onChange={(event) => setKind(event.target.value)} placeholder="Document name, such as Insurance certificate" className={inputClass} />
        <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="What the partner should know" className={inputClass} />
      </div>
    </ActionForm>
  );
}

export function DocumentReview({ accountId, document }: { accountId: string; document: { id: string; kind: string; status: string; reviewNote: string; fileUrl: string } }) {
  const [status, setStatus] = useState(document.status);
  const [reviewNote, setReviewNote] = useState(document.reviewNote);
  const [fileUrl, setFileUrl] = useState(document.fileUrl);
  return (
    <ActionForm action="review-document" userId={accountId} payload={{ document: { id: document.id, kind: document.kind, status, reviewNote, fileUrl } }} confirm={status === "approved" ? "Approve this document?" : status === "rejected" ? "Deny this document?" : "Save this document decision?"} button="Save decision">
      <div className="grid gap-3 sm:grid-cols-3">
        <select value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}>
          <option value="pending">Under review</option>
          <option value="approved">Approve</option>
          <option value="rejected">Deny</option>
          <option value="requested">Request a new file</option>
        </select>
        <input value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} placeholder="Replacement https link" className={inputClass} />
        <input value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Review note" className={inputClass} />
      </div>
    </ActionForm>
  );
}

function ProfileForm({ account, partner }: { account: AccountDossier; partner: boolean }) {
  const [fields, setFields] = useState<Record<string, string | boolean>>({
    first_name: account.firstName,
    other_name: account.otherName,
    last_name: account.lastName,
    phone: account.summary.phone,
    city: account.summary.city,
    area: account.summary.area,
    postcode: account.summary.postcode,
    address_line: account.address,
    nationality: account.summary.nationality,
    occupation: account.occupation,
    date_of_birth: account.dateOfBirth,
    referral_source: account.summary.referral,
    avatar_url: account.summary.avatarUrl,
    assigned_agent: account.assignedAgent,
    business_name: account.businessName,
    trading_name: account.tradingName,
    company_number: account.companyNumber,
    vat_number: account.vatNumber,
    website: account.website,
    description: account.description,
    social_links: account.socialLinks,
    partner_role: account.summary.partnerRole,
    services_offered: account.servicesOffered,
    pricing_notes: account.pricingNotes,
    availability: account.availability,
    working_hours: account.workingHours,
    cities_covered: account.citiesCovered,
    areas_covered: account.areasCovered,
    postcodes_covered: account.postcodesCovered,
    emergency_contact: account.emergencyContact,
    logo_url: account.summary.logoUrl,
    commission_percent: account.commissionPercent,
    disabled_services: account.disabledServices,
    account_manager: account.accountManager,
    verification_status: account.summary.verification,
  });
  const set = (key: string) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setFields((current) => ({ ...current, [key]: event.target.value }));
  return (
    <ActionForm title="Edit account" action="save" userId={account.summary.id} email={account.summary.email} payload={{ fields }} confirm="Save these account details?" button="Save details">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="First name" value={String(fields.first_name)} onChange={set("first_name")} />
        <Field label="Other name" value={String(fields.other_name)} onChange={set("other_name")} />
        <Field label="Last name" value={String(fields.last_name)} onChange={set("last_name")} />
        <Field label="Phone" value={String(fields.phone)} onChange={set("phone")} />
        <Field label="Date of birth" value={String(fields.date_of_birth)} onChange={set("date_of_birth")} type="date" />
        <Field label="Nationality" value={String(fields.nationality)} onChange={set("nationality")} />
        <Field label="Occupation" value={String(fields.occupation)} onChange={set("occupation")} />
        <Field label="Address" value={String(fields.address_line)} onChange={set("address_line")} />
        <Field label="City" value={String(fields.city)} onChange={set("city")} />
        <Field label="Area" value={String(fields.area)} onChange={set("area")} />
        <Field label="Postcode" value={String(fields.postcode)} onChange={set("postcode")} />
        <Field label="Referral source" value={String(fields.referral_source)} onChange={set("referral_source")} />
        <Field label="Photo URL" value={String(fields.avatar_url)} onChange={set("avatar_url")} />
        <Field label="Support agent" value={String(fields.assigned_agent)} onChange={set("assigned_agent")} />
        {partner ? (
          <>
            <Field label="Business name" value={String(fields.business_name)} onChange={set("business_name")} />
            <Field label="Trading name" value={String(fields.trading_name)} onChange={set("trading_name")} />
            <Field label="Company number" value={String(fields.company_number)} onChange={set("company_number")} />
            <Field label="VAT number" value={String(fields.vat_number)} onChange={set("vat_number")} />
            <Field label="Website" value={String(fields.website)} onChange={set("website")} />
            <Field label="Service category" value={String(fields.partner_role)} onChange={set("partner_role")} />
            <Field label="Services" value={String(fields.services_offered)} onChange={set("services_offered")} />
            <Field label="Pricing" value={String(fields.pricing_notes)} onChange={set("pricing_notes")} />
            <Field label="Availability" value={String(fields.availability)} onChange={set("availability")} />
            <Field label="Working hours" value={String(fields.working_hours)} onChange={set("working_hours")} />
            <Field label="Cities covered" value={String(fields.cities_covered)} onChange={set("cities_covered")} />
            <Field label="Areas covered" value={String(fields.areas_covered)} onChange={set("areas_covered")} />
            <Field label="Postcodes covered" value={String(fields.postcodes_covered)} onChange={set("postcodes_covered")} />
            <Field label="Disabled services" value={String(fields.disabled_services)} onChange={set("disabled_services")} />
            <Field label="Emergency contact" value={String(fields.emergency_contact)} onChange={set("emergency_contact")} />
            <Field label="Logo URL" value={String(fields.logo_url)} onChange={set("logo_url")} />
            <Field label="Commission %" value={String(fields.commission_percent)} onChange={set("commission_percent")} />
            <Field label="Account manager" value={String(fields.account_manager)} onChange={set("account_manager")} />
            <label className="grid gap-1 text-sm font-semibold">
              Verification
              <select value={String(fields.verification_status)} onChange={set("verification_status")} className={inputClass}>
                <option value="not_submitted">Not submitted</option>
                <option value="pending">Under review</option>
                <option value="approved">Verification complete</option>
                <option value="rejected">Rejected</option>
                <option value="in_progress">In progress</option>
                <option value="more_info">Additional information required</option>
                <option value="expired">Verification expired</option>
              </select>
            </label>
          </>
        ) : null}
      </div>
      {partner ? <textarea value={String(fields.description)} onChange={set("description")} rows={3} placeholder="Business description" className="rounded-2xl border border-border bg-background px-3 py-2 text-sm" /> : null}
      {partner ? <input value={String(fields.social_links)} onChange={set("social_links")} placeholder="Social links" className={inputClass} /> : null}
    </ActionForm>
  );
}

function StatusControls({ account }: { account: AccountDossier }) {
  const id = account.summary.id;
  const email = account.summary.email;
  return (
    <section className="grid gap-3 rounded-2xl border border-border p-4">
      <h3 className="text-sm font-semibold">Account status</h3>
      <p className="text-sm leading-6 text-muted">Current status: {account.summary.status}. Suspending or banning also blocks sign-in.</p>
      <div className="flex flex-wrap gap-2">
        <Quick action="activate" userId={id} email={email} label="Reactivate" confirm="Reactivate this account?" />
        <Quick action="suspend" userId={id} email={email} label="Suspend" confirm="Suspend this account?" />
        <Quick action="ban" userId={id} email={email} label="Ban" confirm="Ban this account?" danger />
        <Quick action="delete" userId={id} email={email} label="Delete" confirm="" danger typed={email} />
      </div>
    </section>
  );
}

function SecurityControls({ account }: { account: AccountDossier }) {
  const id = account.summary.id;
  const email = account.summary.email;
  const [nextEmail, setNextEmail] = useState(email);
  const [link, setLink] = useState("");
  return (
    <section className="grid gap-3 rounded-2xl border border-border p-4">
      <h3 className="text-sm font-semibold">Security</h3>
      <div className="flex flex-wrap gap-2">
        <Quick action="verify-email" userId={id} email={email} label="Verify email" confirm="Mark this email as confirmed?" />
        <Quick action="verify-phone" userId={id} email={email} label="Verify phone" confirm="Mark this phone as verified by an admin?" />
        <Quick action="reset-password" userId={id} email={email} label="Reset password" confirm="Send a password reset email?" />
        <Quick action="end-sessions" userId={id} email={email} label="End sessions" confirm="End this account's active sessions?" />
        <Quick action="impersonate" userId={id} email={email} label="Open as user" confirm="Create a one-time sign-in link for troubleshooting? It will be written to the audit log." onLink={setLink} />
      </div>
      <ActionForm action="email" userId={id} email={email} payload={{ fields: { email: nextEmail } }} confirm="Change the email address?" button="Change email">
        <input value={nextEmail} onChange={(event) => setNextEmail(event.target.value)} className={inputClass} />
      </ActionForm>
      {link ? <p className="break-all text-xs leading-5 text-muted">Open this in a private window: {link}</p> : null}
      <p className="text-xs leading-5 text-muted">SMS is not connected. Password links are emailed and are not shown here. Login history beyond the last sign-in is not stored.</p>
    </section>
  );
}

function NoticeForm({ account }: { account: AccountDossier }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  return (
    <ActionForm title="In-app notice" action="notice" userId={account.summary.id} email={account.summary.email} payload={{ notice: { subject, body } }} confirm="Save this notice on the account?" onDone={() => { setSubject(""); setBody(""); }}>
      <input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject" className={inputClass} />
      <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={3} placeholder="Message" className="rounded-2xl border border-border bg-background px-3 py-2 text-sm" />
    </ActionForm>
  );
}

function MemberFlags({ account }: { account: AccountDossier }) {
  return (
    <ActionForm title="Access flags" action="save" userId={account.summary.id} email={account.summary.email} payload={{ fields: { ai_disabled: account.aiDisabled, suspicious: account.suspicious } }} confirm="Save these flags?" button="Save flags" live>
      <FlagEditor account={account} keys={["ai_disabled", "suspicious"]} />
    </ActionForm>
  );
}

function PartnerFlags({ account }: { account: AccountDossier }) {
  return (
    <ActionForm title="Listing flags" action="save" userId={account.summary.id} email={account.summary.email} payload={{ fields: { featured: account.summary.featured, hidden_from_search: account.summary.hidden, suspicious: account.suspicious } }} confirm="Save these flags?" button="Save flags" live>
      <FlagEditor account={account} keys={["featured", "hidden_from_search", "suspicious"]} />
    </ActionForm>
  );
}

function FlagEditor({ account, keys }: { account: AccountDossier; keys: string[] }) {
  const labels: Record<string, string> = { ai_disabled: "Disable SettlingAI", suspicious: "Flag suspicious activity", featured: "Feature this partner", hidden_from_search: "Hide from search" };
  const initial: Record<string, boolean> = { ai_disabled: account.aiDisabled, suspicious: account.suspicious, featured: account.summary.featured, hidden_from_search: account.summary.hidden };
  const [values, setValues] = useState(initial);
  return (
    <div className="grid gap-2">
      {keys.map((key) => (
        <label key={key} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={values[key]} onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.checked }))} />
          {labels[key]}
        </label>
      ))}
      <FlagSync values={values} />
    </div>
  );
}

function FlagSync({ values }: { values: Record<string, boolean> }) {
  return <input type="hidden" data-flags={JSON.stringify(values)} />;
}

export function MessageList({ messages }: { messages: AccountMessage[] }) {
  const [query, setQuery] = useState("");
  const [rating, setRating] = useState("all");
  const needle = query.trim().toLowerCase();
  const rows = messages.filter((message) => {
    if (rating !== "all" && message.rating !== rating) return false;
    if (!needle) return true;
    return `${message.question} ${message.answer}`.toLowerCase().includes(needle);
  });
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search questions and replies" className={inputClass} />
        <select value={rating} onChange={(event) => setRating(event.target.value)} className={inputClass}>
          <option value="all">All ratings</option>
          <option value="up">Helpful</option>
          <option value="down">Not helpful</option>
        </select>
      </div>
      {rows.length === 0 ? <p className="text-sm leading-6 text-muted">No SettlingAI messages match.</p> : rows.map((message) => (
        <article key={message.id} className="rounded-2xl border border-border p-4">
          <p className="text-xs font-semibold text-muted">{adminWhen(message.at)}{message.rating ? ` · ${message.rating === "up" ? "Helpful" : message.rating === "down" ? "Not helpful" : message.rating}` : ""}</p>
          <p className="mt-2 text-sm font-semibold">{message.question}</p>
          <p className="mt-2 text-sm leading-6 text-muted">{message.answer || "No reply was stored."}</p>
        </article>
      ))}
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (event: React.ChangeEvent<HTMLInputElement>) => void; type?: string }) {
  return (
    <label className="grid gap-1 text-sm font-semibold">
      {label}
      <input type={type} value={value} onChange={onChange} className={inputClass} />
    </label>
  );
}

function Quick({ action, userId, email, label, confirm, danger, typed, onLink }: { action: string; userId: string; email: string; label: string; confirm: string; danger?: boolean; typed?: string; onLink?: (link: string) => void }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function run() {
    if (typed != null) {
      const entered = window.prompt(`Type ${typed} to delete this account.`);
      if (entered?.trim().toLowerCase() !== typed.toLowerCase()) return;
    } else if (confirm && !window.confirm(confirm)) return;
    setPending(true);
    const response = await fetch("/api/admin/accounts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, userId, email }) });
    const body = (await response.json().catch(() => null)) as { message?: string; link?: string } | null;
    setPending(false);
    setMessage(body?.message || "That action failed.");
    if (body?.link) onLink?.(body.link);
    if (response.ok) router.refresh();
  }
  return (
    <span className="grid gap-1">
      <button type="button" disabled={pending} onClick={() => void run()} className={danger ? "min-h-10 rounded-full border border-danger px-3 text-sm font-semibold text-danger" : "min-h-10 rounded-full border border-border px-3 text-sm font-semibold"}>{label}</button>
      {message ? <span className="max-w-64 text-xs leading-5 text-muted">{message}</span> : null}
    </span>
  );
}

function ActionForm({
  title,
  action,
  userId,
  email = "",
  payload,
  confirm,
  button = "Save",
  children,
  onDone,
}: {
  title?: string;
  action: string;
  userId: string;
  email?: string;
  payload: Record<string, unknown>;
  confirm: string;
  button?: string;
  children: React.ReactNode;
  onDone?: () => void;
  live?: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.confirm(confirm)) return;
    const form = event.currentTarget;
    const hidden = form.querySelector<HTMLInputElement>("[data-flags]");
    const fields = hidden ? { ...(payload.fields as Record<string, unknown> | undefined), ...JSON.parse(hidden.dataset.flags || "{}") } : payload.fields;
    setPending(true);
    const response = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId, email, ...payload, ...(fields ? { fields } : {}) }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || "That action failed.");
    if (response.ok) {
      onDone?.();
      router.refresh();
    }
  }
  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl border border-border p-4">
      {title ? <h3 className="text-sm font-semibold">{title}</h3> : null}
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="min-h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending ? "Saving" : button}</button>
        {message ? <p className="text-sm text-muted">{message}</p> : null}
      </div>
    </form>
  );
}
