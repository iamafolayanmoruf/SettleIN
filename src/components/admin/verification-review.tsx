"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { identityDocumentLabel } from "@/lib/partner/model";
import { statusWord } from "./verification-desk";

type Document = { id: string; label: string; path: string; fileName: string; url: string; status: string; reviewNote: string };
type Detail = {
  userId: string;
  name: string;
  category: string;
  status: string;
  payload: Record<string, unknown>;
  reviewNote: string;
  submittedAt?: string;
  documents: Document[];
};

function statusLabel(status: string) {
  if (status === "approved") return "Correct";
  if (status === "rejected") return "Not correct";
  if (status === "requested") return "Waiting for a new file";
  return "Waiting for review";
}

export function VerificationReview({ userId }: { userId: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [message, setMessage] = useState("");
  const [zoom, setZoom] = useState("");
  const [dialog, setDialog] = useState<"" | "approve" | "more" | "decline" | "approved">("");
  const [reason, setReason] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [pending, setPending] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function load() {
    const response = await fetch(`/api/admin/verification?userId=${userId}`);
    const body = (await response.json()) as { application?: Detail; message?: string };
    if (!response.ok || !body.application) {
      setMessage(body.message || "That application could not be opened.");
      return;
    }
    setDetail(body.application);
  }

  useEffect(() => {
    void load();
  }, [userId]);

  async function decide(decision: "approved" | "rejected" | "request_document") {
    if (!detail) return;
    if (decision === "rejected" && !reason.trim()) {
      setMessage("Write the reason before declining this application.");
      return;
    }
    if (decision === "request_document" && !documentTitle.trim()) {
      setMessage("Name the document you need.");
      return;
    }
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: detail.userId,
        decision,
        note: reason,
        documentTitle,
      }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setMessage(body?.message || "That decision could not be saved.");
      return;
    }
    setDialog(decision === "approved" ? "approved" : "");
    setReason("");
    setDocumentTitle("");
    setMessage(decision === "approved" ? "" : body?.message || "Saved.");
    await load();
  }

  async function reviewDocument(document: Document, documentStatus: "approved" | "rejected") {
    if (!detail) return;
    const note = (notes[document.id] ?? "").trim();
    if (documentStatus === "rejected" && !note) {
      setMessage(`Write why ${document.label} is not correct.`);
      return;
    }
    setPending(true);
    setMessage("");
    const response = await fetch("/api/admin/verification", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: detail.userId,
        decision: "review_document",
        documentId: document.id,
        documentStatus,
        note,
      }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setMessage(body?.message || "That document could not be reviewed.");
      return;
    }
    setMessage(body?.message || "Saved.");
    await load();
  }

  if (!detail) return <p className="text-sm text-muted">{message || "Opening the application."}</p>;

  const personal = detail.payload.personal && typeof detail.payload.personal === "object" ? detail.payload.personal as Record<string, unknown> : {};
  const identity = detail.payload.identity && typeof detail.payload.identity === "object" ? detail.payload.identity as Record<string, unknown> : {};
  const identityCountry = String(identity.country || "");
  const identityType = String(identity.documentType || "");

  return (
    <div className="grid gap-5">
      <Link href="/admin/verification" className="text-sm font-semibold text-primary">Back to Partner Applications</Link>
      <header className="rounded-[1.75rem] border border-border bg-surface p-6">
        <p className="text-sm font-semibold text-primary">{detail.category}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">{detail.name}</h1>
        <p className="mt-2 text-sm text-muted">{statusWord(detail.status)} · {String(personal.email || "No email")} · {String(personal.phone || "No phone")}</p>
        {identityCountry ? <p className="mt-2 text-sm">Identity document from {identityCountry}: {identityDocumentLabel(identityCountry, identityType, detail.category.toLowerCase().includes("driver"))}</p> : <p className="mt-2 text-sm text-muted">Identity country was not chosen on this application.</p>}
        {detail.reviewNote ? <p className="mt-3 text-sm">Last note: {detail.reviewNote}</p> : null}
        <Link href={`/admin/partners/${detail.userId}?tab=files`} className="mt-3 inline-flex text-sm font-semibold text-primary">Open this partner profile</Link>
      </header>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <section className="grid gap-3">
        <h2 className="text-xl font-semibold">Submitted documents</h2>
        <p className="text-sm leading-6 text-muted">Each file the partner sent is saved on their profile. Open it, then mark it correct or not correct. Only the Support Team can see these files.</p>
        {detail.documents.length === 0 ? <p className="text-sm text-muted">No documents are on this application yet.</p> : (
          <div className="grid gap-3">
            {detail.documents.map((document) => (
              <article key={document.id || `${document.path}-${document.fileName}`} className="grid gap-3 rounded-[1.35rem] border border-border bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{document.label}</p>
                    <p className="text-sm text-muted">{document.fileName || "No file yet"} · {statusLabel(document.status)}</p>
                  </div>
                </div>
                {document.reviewNote ? <p className="text-sm leading-6">{document.reviewNote}</p> : null}
                {document.url && document.fileName && !document.fileName.toLowerCase().endsWith(".pdf") ? (
                  <button type="button" className="block w-full" onClick={() => setZoom(document.url)}>
                    <img src={document.url} alt="" className="h-52 w-full rounded-2xl object-cover" />
                  </button>
                ) : null}
                {document.url ? <a className="inline-flex text-sm font-semibold text-primary" href={document.url} target="_blank" rel="noreferrer">Open document</a> : <p className="text-sm text-muted">{document.status === "requested" ? "The partner has not uploaded this file yet." : "This file could not be opened."}</p>}
                {document.fileName && document.status !== "approved" ? (
                  <div className="grid gap-3">
                    <label className="grid gap-1 text-sm font-medium">Note if it is not correct
                      <input className="min-h-11 rounded-2xl border border-border bg-background px-4" value={notes[document.id] ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [document.id]: event.target.value }))} placeholder="What needs to change" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={pending} onClick={() => void reviewDocument(document, "approved")} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Correct</button>
                      <button type="button" disabled={pending} onClick={() => void reviewDocument(document, "rejected")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Not correct</button>
                    </div>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="flex flex-wrap gap-2 rounded-[1.5rem] border border-border bg-surface p-5">
        <button type="button" onClick={() => setDialog("approve")} className="min-h-11 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Approve</button>
        <button type="button" onClick={() => setDialog("more")} className="min-h-11 rounded-full bg-card px-5 text-sm font-semibold">Require more document</button>
        <button type="button" onClick={() => setDialog("decline")} className="min-h-11 rounded-full bg-danger px-5 text-sm font-semibold text-white">Decline</button>
      </section>
      {dialog ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/40 p-4">
          <div className="w-full max-w-md rounded-[1.5rem] bg-surface p-6 shadow-xl">
            {dialog === "approve" ? (
              <>
                <h2 className="text-lg font-semibold">Approve {detail.name}?</h2>
                <p className="mt-2 text-sm leading-6 text-muted">The partner will be told that their application is approved, and their dashboard will open.</p>
                <div className="mt-4 flex gap-2">
                  <button type="button" disabled={pending} onClick={() => void decide("approved")} className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending ? "Approving…" : "Approve"}</button>
                  <button type="button" onClick={() => setDialog("")} className="h-11 rounded-full border border-border px-4 text-sm font-semibold">Cancel</button>
                </div>
              </>
            ) : null}
            {dialog === "approved" ? (
              <>
                <h2 className="text-lg font-semibold">Approved</h2>
                <p className="mt-2 text-sm leading-6 text-muted">{detail.name} is approved. They have been notified and can use the partner dashboard.</p>
                <button type="button" onClick={() => setDialog("")} className="mt-4 h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Done</button>
              </>
            ) : null}
            {dialog === "more" ? (
              <>
                <h2 className="text-lg font-semibold">Require more document</h2>
                <label className="mt-4 grid gap-1 text-sm font-medium">Document name<input className="min-h-11 rounded-2xl border border-border bg-background px-4" value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} placeholder="Insurance certificate" /></label>
                <label className="mt-3 grid gap-1 text-sm font-medium">What they should send<textarea className="min-h-24 rounded-2xl border border-border bg-background px-4 py-3" value={reason} onChange={(event) => setReason(event.target.value)} /></label>
                <div className="mt-4 flex gap-2">
                  <button type="button" disabled={pending} onClick={() => void decide("request_document")} className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{pending ? "Sending…" : "Send request"}</button>
                  <button type="button" onClick={() => setDialog("")} className="h-11 rounded-full border border-border px-4 text-sm font-semibold">Cancel</button>
                </div>
              </>
            ) : null}
            {dialog === "decline" ? (
              <>
                <h2 className="text-lg font-semibold">Decline {detail.name}</h2>
                <p className="mt-2 text-sm leading-6 text-muted">Write the reason. The partner will see it.</p>
                <textarea className="mt-3 min-h-24 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason for declining" />
                <div className="mt-4 flex gap-2">
                  <button type="button" disabled={pending} onClick={() => void decide("rejected")} className="h-11 rounded-full bg-danger px-4 text-sm font-semibold text-white">{pending ? "Declining…" : "Decline"}</button>
                  <button type="button" onClick={() => setDialog("")} className="h-11 rounded-full border border-border px-4 text-sm font-semibold">Cancel</button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
      {zoom ? <button type="button" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" onClick={() => setZoom("")}><img src={zoom} alt="" className="max-h-[90vh] max-w-[90vw] object-contain" /></button> : null}
    </div>
  );
}
