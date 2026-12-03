"use client";

import { useEffect, useState } from "react";

type Row = { userId: string; name: string; category: string; status: string; submittedAt: string; reviewNote: string };
type Document = { label: string; path: string; fileName: string; url: string };
type Detail = { userId: string; category: string; status: string; payload: Record<string, unknown>; reviewNote: string; internalNote: string; reviewedBy: string; reviewedAt: string; bank: { bankName?: string; accountHolder?: string; accountNumber?: string; sortCode?: string } | null; documents: Document[] };

export function VerificationDesk() {
  const [rows, setRows] = useState<Row[]>([]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState("");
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

  async function decide(decision: "approved" | "rejected" | "more_info" | "note") {
    if (!detail) return;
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
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Partner verification</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Review the full application, open each document, then approve, reject, or ask for more information. The partner is emailed and notified in the app.</p>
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
                <td>{row.status.replaceAll("_", " ")}</td>
                <td>{row.submittedAt ? row.submittedAt.slice(0, 16).replace("T", " ") : "—"}</td>
                <td className="px-4"><button type="button" className="font-semibold text-primary" onClick={() => void open(row.userId)}>Review</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {detail ? (
        <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
          <h2 className="text-xl font-semibold">{detail.category} · {detail.status.replaceAll("_", " ")}</h2>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl bg-background p-4 text-sm leading-6">{summary(detail)}</pre>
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
            <button type="button" disabled={pending} onClick={() => void decide("more_info")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Request documents</button>
            <button type="button" disabled={pending} onClick={() => void decide("rejected")} className="min-h-11 rounded-full bg-danger px-4 text-sm font-semibold text-white">Reject</button>
            <button type="button" disabled={pending} onClick={() => void decide("note")} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Save internal note</button>
          </div>
          {detail.reviewedBy ? <p className="text-sm text-muted">Last review by {detail.reviewedBy} {detail.reviewedAt ? `on ${detail.reviewedAt.slice(0, 16).replace("T", " ")}` : ""}.</p> : null}
        </section>
      ) : null}
      {zoom ? <button type="button" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" onClick={() => setZoom("")}><img src={zoom} alt="" className="max-h-[90vh] max-w-[90vw] object-contain" /></button> : null}
    </div>
  );
}

function summary(detail: Detail) {
  const bank = detail.bank ? `${detail.bank.bankName ?? ""} · ${detail.bank.accountHolder ?? ""} · ${detail.bank.sortCode ?? ""} · ${detail.bank.accountNumber ?? ""}` : "No bank details";
  const payload = { ...(detail.payload ?? {}) } as { bank?: unknown };
  delete payload.bank;
  return `Bank (restricted): ${bank}\n\n${JSON.stringify(payload, null, 2)}`;
}
