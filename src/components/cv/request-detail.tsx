"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cvPaymentLabel, cvRefundLabel, cvStatusLabel, refundEligible } from "@/lib/cv/catalog";
import type { CvRequest } from "@/lib/cv/store";

export function CvRequestDetail() {
  const params = useParams<{ id: string }>();
  const [request, setRequest] = useState<CvRequest | null>(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [comments, setComments] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");

  async function load() {
    const response = await fetch(`/api/cv/requests/${params.id}`);
    const body = (await response.json()) as { request?: CvRequest; message?: string };
    if (!response.ok || !body.request) {
      setError(body.message || "That request could not be loaded.");
      return;
    }
    setRequest(body.request);
  }

  useEffect(() => {
    void fetch(`/api/cv/requests/${params.id}`).then(async (response) => {
      const body = (await response.json()) as { request?: CvRequest; message?: string };
      if (!response.ok || !body.request) {
        setError(body.message || "That request could not be loaded.");
        return;
      }
      setRequest(body.request);
    });
  }, [params.id]);


  async function refund(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/cv/requests/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refund", reason, comments }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Refund request sent." : "The refund request could not be sent."));
    if (response.ok) await load();
  }

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  const delivered = request.files.filter((item) => item.kind === "delivered");
  const canDownload = request.status === "ready_for_download" || request.status === "completed";

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <Link href="/uk-cv-assistant/requests" className="text-sm font-semibold text-primary">My CV Requests</Link>
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">{request.jobTitle}</h1>
      <p className="text-sm text-muted">Request ID: {request.reference}</p>
      <p className="text-sm text-muted">Submission Date: {new Date(request.createdAt).toLocaleDateString("en-GB")}</p>
      <p className="text-sm text-muted">Payment Status: {cvPaymentLabel(request.paymentStatus)}</p>
      <p className="text-sm text-muted">Current Status: {cvStatusLabel(request.status)}</p>
      <p className="text-sm text-muted">Last Updated: {new Date(request.updatedAt).toLocaleString("en-GB")}</p>
      {request.paymentStatus !== "paid" && request.status !== "cancelled" ? <Link href={`/uk-cv-assistant/pay/${request.id}`} className="text-sm font-semibold text-primary">Complete payment</Link> : null}
      {request.review ? <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-semibold">Review</h2><p className="mt-2 text-sm leading-6">{request.review}</p></section> : null}
      {request.interviewSuggestions ? <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-semibold">Interview preparation</h2><p className="mt-2 text-sm leading-6">{request.interviewSuggestions}</p></section> : null}
      {request.recommendations ? <section className="rounded-2xl border border-border bg-surface p-4"><h2 className="font-semibold">Recommendations</h2><p className="mt-2 text-sm leading-6">{request.recommendations}</p></section> : null}
      {canDownload ? (
        <section className="grid gap-3 rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-semibold">Download Completed CV</h2>
          {delivered.map((file) => (
            <div key={file.id} className="flex flex-wrap gap-3">
              <a href={`/api/cv/files/${file.id}`} className="text-sm font-semibold text-primary">Download {file.format.toUpperCase()}</a>
              {file.format === "pdf" ? <button type="button" className="text-sm font-semibold text-primary" onClick={() => setPreview(`/api/cv/files/${file.id}`)}>Preview PDF</button> : null}
            </div>
          ))}
          {preview ? <iframe title="CV preview" src={preview} className="h-[32rem] w-full rounded-xl border border-border" /> : null}
        </section>
      ) : null}
      <section className="grid gap-2">
        <h2 className="font-semibold">Payment receipts</h2>
        {request.payments.length === 0 ? <p className="text-sm text-muted">No payment yet.</p> : request.payments.map((payment) => (
          <p key={payment.id} className="text-sm text-muted">{payment.receiptNumber || payment.id} · {cvPaymentLabel(payment.status)} · £{(payment.amountPence / 100).toFixed(2)} · {payment.paidAt ? new Date(payment.paidAt).toLocaleString("en-GB") : "Not paid"}</p>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Admin feedback</h2>
        {request.messages.length === 0 ? <p className="text-sm text-muted">No reply yet.</p> : request.messages.map((item) => (
          <p key={item.id} className="text-sm leading-6">{item.authorName}: {item.body}</p>
        ))}
      </section>
      <section className="grid gap-2">
        <h2 className="font-semibold">Download history</h2>
        {request.downloads.length === 0 ? <p className="text-sm text-muted">No downloads yet.</p> : request.downloads.map((item) => (
          <p key={item.id} className="text-sm text-muted">{new Date(item.createdAt).toLocaleString("en-GB")}</p>
        ))}
      </section>
      {request.refunds.length ? <p className="text-sm">Refund status: {cvRefundLabel(request.refunds[0]?.status ?? request.refundStatus)}</p> : null}
      {refundEligible(request.status, request.paymentStatus) ? (
        <form onSubmit={(event) => void refund(event)} className="grid gap-3 rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-semibold">Request a refund</h2>
          <textarea value={reason} onChange={(event) => setReason(event.target.value)} className="rounded-2xl border border-border bg-background px-4 py-3" placeholder="Reason for requesting a refund" required minLength={4} />
          <textarea value={comments} onChange={(event) => setComments(event.target.value)} className="rounded-2xl border border-border bg-background px-4 py-3" placeholder="Additional comments (optional)" />
          <Button type="submit">Submit Refund Request</Button>
        </form>
      ) : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
    </div>
  );
}
