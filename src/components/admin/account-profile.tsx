import Link from "next/link";
import type { AccountDossier } from "@/lib/admin/accounts";
import { adminDay, adminWhen, initials, pounds } from "@/lib/admin/format";
import { monthSeries } from "@/lib/admin/snapshot";
import { Bars, DataTable, Empty, Panel, Stat } from "./ui";
import { AccountControls, DocumentForm, DocumentReview, ExportAccount, MessageList, NoteEditor, NoteForm, RequestDocument } from "./account-controls";
import { DocumentOpenButton } from "./document-popup";
import { roleTitle } from "@/lib/admin/rbac";
import { RoleAccessCard } from "./role-select";
import { VerifiedPartnerControls } from "./verified-partner-controls";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";

const userTabs = ["overview", "activity", "requests", "ai", "payments", "support", "files", "notes", "timeline", "actions"];
const partnerTabs = ["overview", "business", "verification", "services", "bookings", "earnings", "reviews", "messages", "performance", "activity", "files", "notes", "timeline", "actions"];

export function AccountProfile({ account, tab, kind, assignRoles = false, adminRole = "", adminStatus = "" }: { account: AccountDossier; tab: string; kind: "user" | "partner"; assignRoles?: boolean; adminRole?: string; adminStatus?: string }) {
  const tabs = kind === "user" ? userTabs : partnerTabs;
  const current = tabs.includes(tab) ? tab : "overview";
  const base = kind === "user" ? `/admin/users/${account.summary.id}` : `/admin/partners/${account.summary.id}`;
  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center gap-4">
        <Portrait name={account.summary.name} src={account.summary.avatarUrl} large />
        {kind === "partner" && account.summary.logoUrl.startsWith("https://") ? <Portrait name={account.businessName || account.summary.name} src={account.summary.logoUrl} large /> : null}
        <div>
          <p className="text-sm font-semibold text-primary">{kind === "user" ? "Member" : "Partner"}</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-semibold tracking-[-0.04em]">{account.summary.name}</h1>
            {kind === "partner" && account.summary.partnerVerified ? <VerifiedPartnerBadge /> : null}
          </div>
          <p className="mt-1 text-sm text-muted">{account.summary.email || "No email"} · {account.summary.status} · {account.profileCompletion}% complete{adminStatus === "active" && adminRole ? ` · ${roleTitle(adminRole)}` : ""}</p>
        </div>
        <ExportAccount account={account} />
      </header>
      <nav className="flex gap-2 overflow-x-auto" aria-label="Profile sections">
        {tabs.map((item) => (
          <Link key={item} href={`${base}?tab=${item}`} className={item === current ? "min-h-10 shrink-0 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground inline-flex items-center" : "min-h-10 shrink-0 rounded-full border border-border px-4 text-sm font-semibold inline-flex items-center"}>
            {label(item)}
          </Link>
        ))}
      </nav>
      {assignRoles ? <RoleAccessCard email={account.summary.email} name={account.summary.name} role={adminRole} status={adminStatus} /> : null}
      {current === "overview" ? <Overview account={account} kind={kind} /> : null}
      {current === "business" ? <Business account={account} /> : null}
      {current === "activity" ? <Activity account={account} /> : null}
      {current === "requests" || current === "bookings" ? <Requests account={account} /> : null}
      {current === "ai" || current === "messages" ? <Ai account={account} /> : null}
      {current === "payments" || current === "earnings" ? <Payments account={account} /> : null}
      {current === "support" ? <Support account={account} /> : null}
      {current === "files" || current === "verification" ? <Files account={account} /> : null}
      {current === "services" ? <Services account={account} /> : null}
      {current === "reviews" ? <Reviews /> : null}
      {current === "performance" ? <Performance account={account} /> : null}
      {current === "notes" ? <Notes account={account} /> : null}
      {current === "timeline" ? <Timeline account={account} /> : null}
      {current === "actions" ? <AccountControls account={account} /> : null}
    </div>
  );
}

function Overview({ account, kind }: { account: AccountDossier; kind: "user" | "partner" }) {
  const rows = kind === "user"
    ? [
      ["User ID", account.userCode],
      ["Email", account.summary.email || "—"],
      ["Phone", account.summary.phone || "—"],
      ["Date of birth", account.dateOfBirth ? adminDay(account.dateOfBirth) : "Not collected"],
      ["Nationality", account.summary.nationality || "Not collected"],
      ["Address", account.address || "Not collected"],
      ["City", account.summary.city || "—"],
      ["Area", account.summary.area || "—"],
      ["Postcode", account.summary.postcode || "—"],
      ["Occupation", account.occupation || "Not collected"],
      ["Registered", adminWhen(account.summary.registeredAt)],
      ["Last login", adminWhen(account.summary.lastLogin)],
      ["Account status", account.summary.status],
      ["Email", account.summary.emailVerified ? `Verified ${adminWhen(account.emailConfirmedAt)}` : "Unverified"],
      ["Phone verification", account.phoneVerified ? "Verified by an admin" : "Not verified"],
      ["Referral", account.summary.referral || "Not collected"],
      ["Support agent", account.assignedAgent || "Unassigned"],
      ["SettlingAI", account.aiDisabled ? "Disabled" : "Allowed"],
      ["Suspicious flag", account.suspicious ? "Flagged" : "Clear"],
    ]
    : [
      ["User ID", account.userCode],
      ["Business", account.businessName || "—"],
      ["Trading name", account.tradingName || "—"],
      ["Category", account.summary.partnerRole || "—"],
      ["Email", account.summary.email || "—"],
      ["Phone", account.summary.phone || "—"],
      ["City", account.summary.city || "—"],
      ["Verification", account.summary.verification.replaceAll("_", " ")],
      ["Listing", account.summary.hidden ? "Hidden" : account.summary.featured ? "Featured" : "Listed"],
      ["Account manager", account.accountManager || "Unassigned"],
      ["Registered", adminWhen(account.summary.registeredAt)],
      ["Last login", adminWhen(account.summary.lastLogin)],
      ["Status", account.summary.status],
    ];
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Profile" value={`${account.profileCompletion}%`} />
        <Stat label="Requests" value={String(account.summary.requests)} />
        <Stat label="Completed" value={String(account.summary.completed)} />
        <Stat label={kind === "partner" ? "Recorded earnings" : "AI questions"} value={kind === "partner" ? pounds(account.summary.earningsPence) : String(account.summary.aiUses)} />
      </div>
      {kind === "partner" ? <VerifiedPartnerControls partnerId={account.summary.id} verified={account.summary.partnerVerified} verifiedAt={account.summary.partnerVerifiedAt} verifiedBy={account.summary.partnerVerifiedBy} checksApproved={account.summary.verification === "approved"} /> : null}
      {kind === "partner" ? (
        <Panel title="Bank details for payout">
          {account.bank?.accountNumber ? <p className="text-sm">{account.bank.bankName || "Bank"} · {account.bank.accountHolder || "Account"} · {account.bank.sortCode} · {account.bank.accountNumber}</p> : <Empty>This partner has not saved bank details yet.</Empty>}
        </Panel>
      ) : null}
      <Panel title="Account">
        <dl className="grid gap-3 sm:grid-cols-2">
          {rows.map(([labelText, value]) => (
            <div key={labelText}>
              <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{labelText}</dt>
              <dd className="mt-1 text-sm">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}

function Business({ account }: { account: AccountDossier }) {
  const rows = [
    ["Business name", account.businessName],
    ["Trading name", account.tradingName],
    ["Company number", account.companyNumber],
    ["VAT number", account.vatNumber],
    ["Description", account.description],
    ["Website", account.website],
    ["Social links", account.socialLinks],
    ["Full name", account.summary.name],
    ["Date of birth", account.dateOfBirth ? adminDay(account.dateOfBirth) : ""],
    ["Address", [account.address, account.summary.city, account.summary.area, account.summary.postcode].filter(Boolean).join(", ")],
    ["Email", account.summary.email],
    ["Phone", account.summary.phone],
    ["Nationality", account.summary.nationality],
    ["Emergency contact", account.emergencyContact],
  ];
  return (
    <Panel title="Business and personal details">
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([labelText, value]) => (
          <div key={labelText}>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{labelText}</dt>
            <dd className="mt-1 text-sm">{value || "Not on file"}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function Activity({ account }: { account: AccountDossier }) {
  return (
    <div className="grid gap-4">
      <Panel title="Sign-in">
        <p className="text-sm leading-6 text-muted">Last successful sign-in: {adminWhen(account.summary.lastLogin)}. The sign-in service does not keep a history of IP addresses, devices, browsers, or failed attempts. Actions taken on this desk record the admin&apos;s IP address and browser.</p>
      </Panel>
      <Panel title="Recent admin actions">
        {account.audit.length === 0 ? <Empty>No admin actions have been recorded for this account.</Empty> : (
          <DataTable columns={["When", "Admin", "Action", "Previous", "New", "IP", "Device"]} rows={account.audit.map((entry) => [adminWhen(entry.at), entry.admin, entry.action, entry.previous || "—", entry.next || "—", entry.ip || "—", entry.device || "—"])} />
        )}
      </Panel>
    </div>
  );
}

function Requests({ account }: { account: AccountDossier }) {
  const counts = ["Accommodation", "Airport pickup", "Job support", "Personal assistance"].map((service) => ({ label: service, value: account.requests.filter((item) => item.service === service).length }));
  return (
    <div className="grid gap-4">
      <Panel title="By service">
        <Bars series={counts} />
        <p className="mt-3 text-sm leading-6 text-muted">Driving lessons, CV assistance, translation, and legal services have no requests stored yet.</p>
      </Panel>
      <Panel title="History">
        {account.requests.length === 0 ? <Empty>This account has not submitted a request.</Empty> : (
          <DataTable columns={["Request", "Service", "Status", "Partner", "Created", "Completed", "Customer notes", "Internal notes"]} rows={account.requests.map((item) => [item.id, item.service, item.status.replaceAll("_", " "), item.partner, adminWhen(item.createdAt), item.completedAt ? adminWhen(item.completedAt) : "—", item.customerNotes || "—", item.partnerNotes || "—"])} />
        )}
      </Panel>
    </div>
  );
}

function Ai({ account }: { account: AccountDossier }) {
  return (
    <Panel title="SettlingAI">
      <p className="mb-3 text-sm leading-6 text-muted">Questions stored on the server for this account. Nothing is shown from a browser that never synced.</p>
      <MessageList messages={account.messages} />
    </Panel>
  );
}

function Payments({ account }: { account: AccountDossier }) {
  const paid = account.payments.filter((item) => item.paidAt);
  const outstanding = account.payments.filter((item) => !item.paidAt);
  const series = monthSeries(paid.map((item) => item.paidAt));
  const pendingPence = account.payouts.filter((item) => item.status !== "Paid").reduce((sum, item) => sum + item.amountPence, 0);
  const paidPence = account.payouts.filter((item) => item.status === "Paid").reduce((sum, item) => sum + item.amountPence, 0);
  const sort = account.bank?.sortCode?.length === 6 ? `${account.bank.sortCode.slice(0, 2)}-${account.bank.sortCode.slice(2, 4)}-${account.bank.sortCode.slice(4)}` : account.bank?.sortCode || "";
  return (
    <div className="grid gap-4">
      {account.summary.accountType === "partner" ? (
        <>
          <Panel title="Bank details for payout">
            {account.bank?.accountNumber ? (
              <dl className="grid gap-3 sm:grid-cols-2">
                <div><dt className="text-xs font-semibold tracking-wide text-muted uppercase">Account name</dt><dd className="mt-1 text-sm">{account.bank.accountHolder || "—"}</dd></div>
                <div><dt className="text-xs font-semibold tracking-wide text-muted uppercase">Bank</dt><dd className="mt-1 text-sm">{account.bank.bankName || "—"}</dd></div>
                <div><dt className="text-xs font-semibold tracking-wide text-muted uppercase">Sort code</dt><dd className="mt-1 text-sm">{sort || "—"}</dd></div>
                <div><dt className="text-xs font-semibold tracking-wide text-muted uppercase">Account number</dt><dd className="mt-1 text-sm">{account.bank.accountNumber}</dd></div>
              </dl>
            ) : <Empty>This partner has not saved bank details yet.</Empty>}
          </Panel>
          <div className="grid gap-3 sm:grid-cols-2">
            <Stat label="Pending payout" value={pounds(pendingPence)} />
            <Stat label="Paid" value={pounds(paidPence)} />
          </div>
          <Panel title="Partner payouts">
            {account.payouts.length === 0 ? <Empty>No delivered trips are waiting for this partner.</Empty> : (
              <DataTable columns={["Trip", "Status", "Amount", "Paid"]} rows={account.payouts.map((item) => [item.bookingId, item.status, pounds(item.amountPence), item.paidAt ? adminWhen(item.paidAt) : "—"])} />
            )}
          </Panel>
        </>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Paid" value={pounds(paid.reduce((sum, item) => sum + item.amountPence, 0))} />
        <Stat label="Outstanding" value={pounds(outstanding.reduce((sum, item) => sum + item.amountPence, 0))} />
        <Stat label="Commission" value={account.commissionPercent ? `${account.commissionPercent}%` : "Not set"} />
      </div>
      <Panel title="Payments by month"><Bars series={series} /></Panel>
      <Panel title="History">
        {account.payments.length === 0 ? <Empty>No payments, refunds, receipts, or invoices are stored for this account. Airport pickup payments appear here when the passenger email matches.</Empty> : (
          <DataTable columns={["Reference", "Description", "Status", "Amount", "Created", "Paid"]} rows={account.payments.map((item) => [item.id, item.label, item.status, pounds(item.amountPence), adminWhen(item.createdAt), adminWhen(item.paidAt)])} />
        )}
      </Panel>
    </div>
  );
}

function Support({ account }: { account: AccountDossier }) {
  return (
    <div className="grid gap-4">
      <Panel title="Tickets and conversations">
        <Empty>No support tickets, live chats, or email transcripts are stored yet.</Empty>
      </Panel>
      <Panel title="Notices sent from this desk">
        {account.notices.length === 0 ? <Empty>No in-app notices yet.</Empty> : (
          <DataTable columns={["When", "Subject", "Message"]} rows={account.notices.map((notice) => [adminWhen(notice.createdAt), notice.subject || "—", notice.body])} />
        )}
      </Panel>
    </div>
  );
}

function Files({ account }: { account: AccountDossier }) {
  return (
    <div className="grid gap-4">
      <RequestDocument accountId={account.summary.id} />
      <DocumentForm accountId={account.summary.id} />
      <Panel title="Documents">
        <p className="text-sm leading-6 text-muted">Approved files are saved on this profile. Open a document in the viewer. Only the Support Team can see these files.</p>
        {account.documents.length === 0 ? <Empty>No passport, visa, CV, licence, or vehicle documents are on file.</Empty> : (
          <div className="grid gap-4">
            {account.documents.map((document) => (
              <article key={document.id} className="grid gap-3 rounded-2xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{document.kind}</p>
                    <p className="text-sm text-muted">{document.fileName || "No file yet"} · {document.status === "approved" ? "Correct" : document.status === "rejected" ? "Not correct" : document.status === "requested" ? "Waiting for a new file" : "Waiting for review"} · {adminWhen(document.createdAt)}</p>
                  </div>
                  <DocumentOpenButton title={document.kind} fileName={document.fileName} url={document.fileUrl} />
                </div>
                {document.reviewNote ? <p className="text-sm leading-6">{document.reviewNote}</p> : null}
                <DocumentReview accountId={account.summary.id} document={document} />
              </article>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}

function Services({ account }: { account: AccountDossier }) {
  const rows = [
    ["Services", account.servicesOffered],
    ["Pricing", account.pricingNotes],
    ["Availability", account.availability],
    ["Working hours", account.workingHours],
    ["Cities", account.citiesCovered],
    ["Areas", account.areasCovered],
    ["Postcodes", account.postcodesCovered],
    ["Disabled services", account.disabledServices],
  ];
  return (
    <Panel title="Coverage">
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([labelText, value]) => (
          <div key={labelText}>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{labelText}</dt>
            <dd className="mt-1 text-sm">{value || "Not set"}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">Edit these from the Actions tab.</p>
    </Panel>
  );
}

function Reviews() {
  return <Panel title="Reviews"><Empty>No customer reviews or complaints have been submitted. Reply, hide, and remove will appear on each review when one exists.</Empty></Panel>;
}

function Performance({ account }: { account: AccountDossier }) {
  const total = account.requests.length;
  const completed = account.requests.filter((item) => item.status === "completed").length;
  const cancelled = account.requests.filter((item) => item.status === "cancelled").length;
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Requests on file" value={String(total)} />
        <Stat label="Completed" value={total ? `${Math.round((completed / total) * 100)}%` : "—"} hint={total ? `${completed} completed` : "No assigned work yet"} />
        <Stat label="Cancelled" value={total ? `${Math.round((cancelled / total) * 100)}%` : "—"} />
        <Stat label="Last active" value={adminDay(account.summary.lastLogin)} />
      </div>
      <Panel title="What is not measured yet">
        <Empty>Acceptance rate, average response time, repeat customers, and star ratings need bookings assigned to this partner and a review record. Those are not on file, so they are not shown as zero.</Empty>
      </Panel>
    </div>
  );
}

function Notes({ account }: { account: AccountDossier }) {
  return (
    <div className="grid gap-4">
      <NoteForm accountId={account.summary.id} />
      {account.notes.length === 0 ? <Panel title="Notes"><Empty>No private notes yet. Members and partners cannot see this section.</Empty></Panel> : account.notes.map((note) => (
        <Panel key={note.id} title={`${note.author} · ${adminWhen(note.createdAt)}`}>
          <p className="mb-3 text-sm leading-6">{note.body}</p>
          <p className="mb-3 text-xs text-muted">{[note.tags && `Tags: ${note.tags}`, note.followUp && `Follow-up: ${note.followUp}`].filter(Boolean).join(" · ") || "No tags"}</p>
          <NoteEditor accountId={account.summary.id} note={note} />
        </Panel>
      ))}
    </div>
  );
}

function Timeline({ account }: { account: AccountDossier }) {
  return (
    <Panel title="Timeline">
      {account.timeline.length === 0 ? <Empty>No events yet.</Empty> : (
        <ol className="grid gap-3">
          {account.timeline.map((event, index) => (
            <li key={`${event.at}-${index}`} className="grid grid-cols-[9rem_1fr] gap-3 text-sm">
              <span className="text-muted">{adminWhen(event.at)}</span>
              <span>{event.label}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function label(tab: string) {
  const names: Record<string, string> = { ai: "AI", overview: "Overview", activity: "Activity", requests: "Requests", payments: "Payments", support: "Support", files: "Files", notes: "Notes", timeline: "Timeline", actions: "Actions", business: "Business", verification: "Verification", services: "Services", bookings: "Bookings", earnings: "Earnings", reviews: "Reviews", messages: "Messages", performance: "Performance" };
  return names[tab] ?? tab;
}

function Portrait({ name, src, large }: { name: string; src: string; large?: boolean }) {
  const size = large ? "h-16 w-16 text-lg" : "h-8 w-8 text-xs";
  if (src.startsWith("https://")) return <img src={src} alt="" className={`${size} rounded-full object-cover`} />;
  return <span className={`grid ${size} place-items-center rounded-full bg-lavender font-semibold text-primary`}>{initials(name)}</span>;
}
