"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = { userId: string; name: string; category: string; status: string; submittedAt: string; reviewNote: string };
type Document = { label: string; path: string; fileName: string; url: string };
type FollowUp = { id: string; kind: string; fileName: string; status: string; reviewNote: string; url: string };
type Detail = { userId: string; category: string; status: string; payload: Record<string, unknown>; reviewNote: string; internalNote: string; reviewedBy: string; reviewedAt: string; bank: { bankName?: string; accountHolder?: string; accountNumber?: string; sortCode?: string } | null; documents: Document[]; followUps?: FollowUp[] };

export function VerificationDesk() {
  const [rows, setRows] = useState<Row[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
  const [extraTitle, setExtraTitle] = useState("");
  const [extraNote, setExtraNote] = useState("");
  const [zoom, setZoom] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function loadList() {
    const response = await fetch("/api/admin/verification");
    const body = (await response.json()) as { applications?: Row[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Applications could not be loaded.");
      return;
    }
    setRows(body.applications ?? []);
  }

  useEffect(() => {
    void loadList();
  }, []);

  async function open(userId: string) {
    const response = await fetch(`/api/admin/verification?userId=${userId}`);
    const body = (await response.json()) as { application?: Detail; message?: string };
    if (!response.ok || !body.application) {
      setMessage(body.message || "That application could not be opened.");
      return;
    }
    setDetail(body.application);
    setNote(body.application.reviewNote || "");
    setZoom("");
  }

  async function requestExtra() {
    if (!detail) return;
    setPending(true);
    const response = await fetch("/api/admin/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: detail.userId, decision: "request_document", documentTitle: extraTitle, note: extraNote }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    setMessage(body.message || (response.ok ? "Requested." : "The request could not be saved."));
    if (response.ok) {
      setExtraTitle("");
      setExtraNote("");
      await open(detail.userId);
    }
  }

  async function reviewExtra(documentId: string, documentStatus: "approved" | "rejected" | "requested") {
    if (!detail) return;
    const label = documentStatus === "approved" ? "Approve this document? The partner will see it as approved." : documentStatus === "rejected" ? "Deny this document? The partner will need to upload it again." : "Ask the partner for a new file?";
    if (!window.confirm(label)) return;
    setPending(true);
    const response = await fetch("/api/admin/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: detail.userId, decision: "review_document", documentId, documentStatus, note }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    setMessage(body.message || (response.ok ? "Updated." : "That document could not be updated."));
    if (response.ok) await open(detail.userId);
  }

  async function decide(decision: "approved" | "rejected" | "more_info" | "note") {
    if (!detail) return;
    if (decision === "approved" && !window.confirm("Approve this partner? Verification will be marked complete.")) return;
    if (decision === "rejected" && !window.confirm("Deny this application? The partner will be notified.")) return;
    setPending(true);
    const response = await fetch("/api/admin/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: detail.userId, decision, note }),
    });
    const body = (await response.json()) as { message?: string };
    setPending(false);
    setMessage(body.message || (response.ok ? "Updated." : "The decision could not be saved."));
    if (response.ok) {
      await loadList();
      await open(detail.userId);
    }
  }

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Partner Applications</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">The Support Team can review every application, open or download documents, approve, reject, ask for another document, suspend a partner, or reactivate them.</p>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <div className="overflow-x-auto rounded-[1.5rem] border border-border">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-card text-muted"><tr><th className="px-4 py-3">Partner</th><th>Category</th><th>Status</th><th>Submitted</th><th></th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td className="px-4 py-6 text-muted" colSpan={5}>No partner applications yet.</td></tr> : rows.map((row) => (
              <tr key={row.userId} className="border-t border-border">
                <td className="px-4 py-3 font-semibold">{row.name}</td>
                <td>{row.category}</td>
                <td>{statusWord(row.status)}</td>
                <td>{row.submittedAt ? row.submittedAt.slice(0, 16).replace("T", " ") : "—"}</td>
                <td className="px-4"><button type="button" className="font-semibold text-primary" onClick={() => void open(row.userId)}>Review</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail ? (
        <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-xl font-semibold">{detail.category} · {statusWord(detail.status)}</h2>
          {detail.status === "approved" ? <p className="rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">Verification complete. The submitted documents are saved on this partner profile.</p> : null}
          <ApplicationText detail={detail} />
          <PartnerActions userId={detail.userId} status={detail.status} />
          <div className="grid gap-3 sm:grid-cols-2">
            {detail.documents.map((document) => (
              <article key={`${document.path}-${document.fileName}`} className="rounded-2xl border border-border p-3">
                <p className="text-sm font-semibold">{document.label}</p>
                <p className="text-sm text-muted">{document.fileName}</p>
                {document.url && !document.fileName.toLowerCase().endsWith(".pdf") ? <button type="button" onClick={() => setZoom(document.url)}><img src={document.url} alt="" className="mt-2 h-36 w-full rounded-xl object-cover" /></button> : null}
                {document.url ? <a className="mt-2 inline-flex text-sm font-semibold text-primary" href={document.url} target="_blank" rel="noreferrer">Download</a> : null}
              </article>
            ))}
          </div>
          <label className="grid gap-1 text-sm font-medium">Note to the partner, or an internal note<textarea className="min-h-24 rounded-2xl border border-border bg-background px-4 py-3" value={note} onChange={(event) => setNote(event.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={pending} onClick={() => void decide("approved")} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Approve</button>
            <button type="button" disabled={pending} onClick={() => void decide("more_info")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Additional information required</button>
            <button type="button" disabled={pending} onClick={() => void decide("rejected")} className="min-h-11 rounded-full bg-danger px-4 text-sm font-semibold text-white">Reject</button>
            <button type="button" disabled={pending} onClick={() => void decide("note")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Save internal note</button>
          </div>
          {detail.reviewedBy ? <p className="text-sm text-muted">Last review by {detail.reviewedBy} {detail.reviewedAt ? `on ${detail.reviewedAt.slice(0, 16).replace("T", " ")}` : ""}.</p> : null}
          <section className="grid gap-3 rounded-2xl border border-border p-4">
            <h3 className="text-sm font-semibold">Additional documents</h3>
            <p className="text-sm leading-6 text-muted">The partner chooses the file and presses Submit. Nothing is sent until they do. Approve and deny each ask you to confirm.</p>
            {(detail.followUps ?? []).length === 0 ? <p className="text-sm text-muted">No extra documents are waiting.</p> : (detail.followUps ?? []).map((item) => (
              <article key={item.id} className="grid gap-2 rounded-2xl bg-background p-3">
                <p className="text-sm font-semibold">{item.kind} · {item.status === "approved" ? "Approved" : item.status === "rejected" ? "Denied" : item.status === "requested" ? "Requested" : "Submitted"}</p>
                <p className="text-sm text-muted">{item.fileName || "No file yet"}{item.reviewNote ? ` · ${item.reviewNote}` : ""}</p>
                {item.url ? <a className="text-sm font-semibold text-primary" href={item.url} target="_blank" rel="noreferrer">Open file</a> : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={pending || !item.fileName} onClick={() => void reviewExtra(item.id, "approved")} className="min-h-10 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground">Approve</button>
                  <button type="button" disabled={pending || !item.fileName} onClick={() => void reviewExtra(item.id, "rejected")} className="min-h-10 rounded-full bg-danger px-3 text-sm font-semibold text-white">Deny</button>
                  <button type="button" disabled={pending} onClick={() => void reviewExtra(item.id, "requested")} className="min-h-10 rounded-full bg-card px-3 text-sm font-semibold">Request a new file</button>
                </div>
              </article>
            ))}
            <label className="grid gap-1 text-sm font-medium">Document name<input className="min-h-11 rounded-2xl border border-border bg-background px-4" value={extraTitle} onChange={(event) => setExtraTitle(event.target.value)} placeholder="Insurance certificate" /></label>
            <label className="grid gap-1 text-sm font-medium">Message to the partner<textarea className="min-h-20 rounded-2xl border border-border bg-background px-4 py-3" value={extraNote} onChange={(event) => setExtraNote(event.target.value)} placeholder="What they should upload" /></label>
            <button type="button" disabled={pending} onClick={() => void requestExtra()} className="min-h-11 w-fit rounded-full bg-card px-4 text-sm font-semibold">Request this document</button>
          </section>
        </section>
      ) : null}
      {zoom ? <button type="button" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" onClick={() => setZoom("")}><img src={zoom} alt="" className="max-h-[90vh] max-w-[90vw] object-contain" /></button> : null}
    </div>
  );
}

function statusWord(status: string) {
  if (status === "approved") return "Approved";
  if (status === "pending" || status === "submitted") return "Pending Verification";
  if (status === "rejected") return "Rejected";
  if (status === "more_info") return "Action Required";
  if (status === "suspended") return "Suspended";
  if (status === "expired") return "Action Required";
  if (status === "in_progress" || status === "not_submitted" || status === "draft") return "Draft";
  return "Draft";
}

function PartnerActions({ userId, status }: { userId: string; status: string }) {
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function run(action: "suspend" | "ban" | "activate") {
    const label = action === "ban" ? "Ban this partner?" : action === "suspend" ? "Suspend this partner?" : "Reactivate this partner?";
    if (!window.confirm(label)) return;
    setPending(true);
    const response = await fetch("/api/admin/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, userId }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    setMessage(body?.message || (response.ok ? "Updated." : "That action failed."));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href={`/admin/partners/${userId}`} className="inline-flex min-h-11 items-center rounded-full bg-card px-4 text-sm font-semibold">Open profile</Link>
      {status === "approved" ? <span className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground">Verification Complete</span> : null}
      <button type="button" disabled={pending} onClick={() => void run("suspend")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Suspend</button>
      <button type="button" disabled={pending} onClick={() => void run("ban")} className="min-h-11 rounded-full bg-danger px-4 text-sm font-semibold text-white">Ban</button>
      <button type="button" disabled={pending} onClick={() => void run("activate")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Reactivate</button>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
    </div>
  );
}

const choiceLabels: Record<string, string> = {
  passport: "Passport",
  driving_licence: "UK driving licence",
  biometric_residence_permit: "Biometric residence permit",
  national_identity_card: "National identity card",
  share_code: "Share code",
  visa: "Visa",
  brp: "Biometric residence permit",
  british_passport: "British or Irish passport",
  other: "Other evidence",
  male: "Male",
  female: "Female",
  "prefer-not": "Prefer not to say",
};

function titled(value: unknown) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  if (typeof value !== "string") return "";
  const text = value.trim();
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const date = new Date(`${text}T00:00:00`);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }
  return choiceLabels[text] ?? text.replaceAll("_", " ");
}

function sortCode(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 6 ? `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}` : value;
}

function fileName(value: unknown) {
  if (!value || typeof value !== "object" || !("fileName" in value)) return "";
  return String((value as { fileName?: string }).fileName ?? "");
}

function ApplicationText({ detail }: { detail: Detail }) {
  const payload = detail.payload ?? {};
  const personal = record(payload.personal);
  const identity = record(payload.identity);
  const work = record(payload.rightToWork);
  const professional = record(payload.professional);
  const driver = record(payload.driver);
  const photos = record(driver.photos);
  const assistant = record(payload.assistant);
  const accommodation = record(payload.accommodation);
  const recruitment = record(payload.recruitment);
  const bank = detail.bank ?? {};
  const name = [personal.firstName, personal.otherName, personal.lastName].map((part) => titled(part)).filter(Boolean).join(" ");
  const address = [personal.houseNumber, personal.street, personal.city, personal.county, personal.postcode, personal.country].map((part) => titled(part)).filter(Boolean).join(", ");
  const sections = [
    section("Personal information", [
      ["Name", name],
      ["First name", titled(personal.firstName)],
      ["Other name", titled(personal.otherName)],
      ["Last name", titled(personal.lastName)],
      ["Email", titled(personal.email)],
      ["Phone", titled(personal.phone)],
      ["Date of birth", titled(personal.dateOfBirth)],
      ["Gender", titled(personal.gender)],
      ["Nationality", titled(personal.nationality)],
      ["Ethnicity", titled(personal.ethnicity)],
      ["Marital status", titled(personal.maritalStatus)],
      ["Languages spoken", titled(personal.languages)],
      ["Address", address],
    ]),
    section("Identity", [
      ["Document type", titled(identity.documentType)],
      ["Identity document", fileName(identity.document)],
      ["Profile photo", fileName(identity.selfie)],
    ]),
    section("Right to work", [
      ["Evidence", titled(work.evidenceType)],
      ["Share code", titled(work.shareCode)],
      ["Document", fileName(work.document)],
      ["Declaration accepted", titled(work.declaration)],
    ]),
    section("Bank", [
      ["Bank name", titled(bank.bankName)],
      ["Account holder", titled(bank.accountHolder)],
      ["Sort code", sortCode(titled(bank.sortCode))],
      ["Account number", titled(bank.accountNumber)],
    ]),
    section("National Insurance", [["National Insurance number", titled(payload.nationalInsurance)]]),
    section("Professional information", [
      ["Years of experience", titled(professional.years)],
      ["Areas covered", titled(professional.areas)],
      ["Cities covered", titled(professional.cities)],
      ["Postcodes covered", titled(professional.postcodes)],
      ["About", titled(professional.bio)],
      ["Days available", titled(professional.days)],
      ["Hours", titled(professional.hours)],
      ["Emergency contact", titled(professional.emergencyName)],
      ["Emergency phone", titled(professional.emergencyPhone)],
      ["Website", titled(professional.website)],
      ["LinkedIn", titled(professional.linkedin)],
      ["Company name", titled(professional.companyName)],
      ["Company number", titled(professional.companyNumber)],
    ]),
    section("Vehicle and licence", [
      ["Driving licence (front)", fileName(driver.licenceFront)],
      ["Driving licence (back)", fileName(driver.licenceBack)],
      ["Vehicle make", titled(driver.make)],
      ["Vehicle model", titled(driver.model)],
      ["Year", titled(driver.year)],
      ["Colour", titled(driver.colour)],
      ["Registration", titled(driver.plate)],
      ["Seats", titled(driver.seats)],
      ["Luggage space", titled(driver.luggage)],
      ["Vehicle front", fileName(photos.front)],
      ["Vehicle rear", fileName(photos.rear)],
      ["Vehicle left side", fileName(photos.left)],
      ["Vehicle right side", fileName(photos.right)],
      ["Vehicle interior", fileName(photos.interior)],
      ["Vehicle boot", fileName(photos.boot)],
      ["Insurance certificate", fileName(driver.insurance)],
      ["MOT certificate", fileName(driver.mot)],
      ["V5C logbook", fileName(driver.v5c)],
      ["Private hire licence", fileName(driver.privateHire)],
    ]),
    section("Personal assistant", [
      ["Skills", titled(assistant.skills)],
      ["Availability", titled(assistant.availability)],
      ["DBS certificate", fileName(assistant.dbs)],
    ]),
    section("Accommodation", [
      ["Business name", titled(accommodation.businessName)],
      ["Proof of address", fileName(accommodation.proofOfAddress)],
      ["Company registration", fileName(accommodation.companyRegistration)],
    ]),
    section("Recruitment agency", [
      ["Company name", titled(recruitment.companyName)],
      ["Registration number", titled(recruitment.registrationNumber)],
      ["Address", titled(recruitment.address)],
      ["Experience", titled(recruitment.experience)],
    ]),
  ].filter((group) => group.rows.length > 0);

  return (
    <div className="grid gap-5">
      {sections.map((group) => (
        <section key={group.title} className="grid gap-3">
          <h3 className="text-sm font-semibold">{group.title}</h3>
          <dl className="overflow-hidden rounded-2xl border border-border">
            {group.rows.map(([title, value]) => (
              <div key={title} className="grid gap-1 border-t border-border bg-background px-4 py-3 first:border-t-0 sm:grid-cols-[220px_1fr] sm:items-baseline">
                <dt className="text-sm text-muted">{title}</dt>
                <dd className="text-sm font-medium text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function record(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function section(title: string, rows: [string, string][]) {
  return { title, rows: rows.filter(([, value]) => value.trim()) };
}
