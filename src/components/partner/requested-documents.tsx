"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { loadDriverDocuments, submitPartnerReview, uploadFollowUp, type StoredDocument } from "@/lib/auth/driver-files";
import { loadVerificationState } from "@/lib/partner/status";

export function RequestedDocuments({ userId, reviewNote }: { userId: string; reviewNote?: string }) {
  const [rows, setRows] = useState<StoredDocument[] | null>(null);
  const [chosen, setChosen] = useState<Record<string, File>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    void loadDriverDocuments(userId).then(setRows);
  }, [userId]);

  const open = (rows ?? []).filter((row) => row.status === "Requested" || row.status === "Rejected" || row.status === "Pending");
  const waiting = open.filter((row) => row.status !== "Pending");
  const focus = waiting[0] ?? open[0];

  function pick(id: string, file: File | undefined) {
    if (!file) return;
    setChosen((current) => ({ ...current, [id]: file }));
    setPreviews((current) => {
      if (current[id]) URL.revokeObjectURL(current[id]);
      return { ...current, [id]: file.type.startsWith("image/") ? URL.createObjectURL(file) : "" };
    });
    setMessage("");
  }

  async function send() {
    if (waiting.some((row) => !chosen[row.id])) {
      setMessage("Choose the requested document, then press Submit.");
      return;
    }
    setPending(true);
    setMessage("");
    for (const row of waiting) {
      const uploaded = await uploadFollowUp(userId, row.id, chosen[row.id]);
      if (!uploaded.ok) {
        setPending(false);
        setMessage(uploaded.message);
        return;
      }
    }
    const submitted = await submitPartnerReview();
    setPending(false);
    if (!submitted.ok) {
      setMessage(submitted.message);
      return;
    }
    await loadVerificationState(true);
    setSent(true);
    setMessage(submitted.message);
    setRows(await loadDriverDocuments(userId));
  }

  if (!rows) return <p className="px-5 py-16 text-muted">Opening the document request…</p>;

  if (sent || (open.length > 0 && waiting.length === 0)) {
    return (
      <div className="mx-auto grid w-full max-w-xl gap-5 px-4 py-12">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] border border-border bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-primary">Document received</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">Thank you. It is with the Support Team.</h1>
          <p className="mt-3 text-sm leading-6 text-muted">You only needed to send this one file. Everything already accepted stays saved. We will tell you when the review is finished.</p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-xl gap-5 px-4 py-10 md:py-14">
      <header>
        <p className="text-sm font-semibold text-primary">One document</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.045em]">{focus ? focus.kind : "A document is needed"}</h1>
        <p className="mt-3 text-muted">Upload only this file. Everything already accepted stays saved.</p>
      </header>
      {reviewNote || focus?.reviewNote ? (
        <blockquote className="rounded-[1.5rem] bg-accent px-5 py-4 text-sm leading-6">
          {focus?.reviewNote || reviewNote}
        </blockquote>
      ) : null}
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      {open.length === 0 ? <p className="text-sm text-muted">No file is waiting. The Support Team note above is the latest update.</p> : null}
      {waiting.map((row, index) => (
        <motion.article key={row.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.06 }} className="grid gap-4 rounded-[2rem] border border-border bg-surface p-5 shadow-[0_18px_50px_rgba(16,36,67,0.06)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{row.status === "Rejected" ? "Please send this again" : "Requested"}</p>
              <h2 className="mt-1 text-xl font-semibold">{row.kind}</h2>
            </div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">{index + 1}</span>
          </div>
          {row.reviewNote && row.reviewNote !== reviewNote ? <p className="text-sm leading-6">{row.reviewNote}</p> : null}
          <label
            className="grid min-h-44 cursor-pointer place-items-center rounded-[1.5rem] border border-dashed border-primary/40 bg-background px-4 py-6 text-center"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              pick(row.id, event.dataTransfer.files?.[0]);
            }}
          >
            {previews[row.id] ? <img src={previews[row.id]} alt="" className="mb-3 h-28 w-full rounded-2xl object-cover" /> : null}
            <span className="text-sm font-semibold">{chosen[row.id] ? chosen[row.id].name : "Drop the file here, or choose it"}</span>
            <span className="mt-1 text-sm text-muted">JPG, PNG, WebP, or PDF. Up to 8 MB.</span>
            <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={pending} onChange={(event) => pick(row.id, event.target.files?.[0])} />
          </label>
        </motion.article>
      ))}
      {waiting.length > 0 ? (
        <button type="button" disabled={pending} onClick={() => void send()} className="min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          {pending ? "Sending…" : waiting.length === 1 ? "Submit this document" : "Submit these documents"}
        </button>
      ) : null}
    </div>
  );
}
