"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { documentServiceLabel, documentStatusLabel, filesReady } from "@/lib/documents/catalog";
import type { DocumentRequest } from "@/lib/documents/store";

function when(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function DocumentRequestDetail() {
  const params = useParams<{ id: string }>();
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/documents/requests/${params.id}`).then(async (response) => {
      const body = (await response.json()) as { request?: DocumentRequest; message?: string };
      if (!response.ok || !body.request) {
        setError(body.message || "That request could not be loaded.");
        return;
      }
      setRequest(body.request);
    });
  }, [params.id]);

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  const ready = filesReady(request.status);
  const delivered = request.files.filter((file) => file.kind === "delivered");

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <Link href="/document-translation/requests" className="text-sm font-semibold text-primary">My Document Requests</Link>
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">{request.documentTitle}</h1>
      {request.paymentStatus === "paid" && request.status === "paid" ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm">Thank you! Your payment has been received successfully. Our Document Translation Team is now reviewing your request. You will receive a notification once your completed document is ready.</p> : null}
      <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
        <p><span className="font-semibold">Request ID:</span> {request.reference}</p>
        <p><span className="font-semibold">Service type:</span> {documentServiceLabel(request.serviceType)}{request.serviceOther ? ` · ${request.serviceOther}` : ""}</p>
        <p><span className="font-semibold">Document type:</span> {request.documentType}</p>
        <p><span className="font-semibold">Date submitted:</span> {when(request.createdAt)}</p>
        <p><span className="font-semibold">Payment status:</span> {request.paymentStatus === "paid" ? "Paid" : "Payment Pending"}</p>
        <p><span className="font-semibold">Current status:</span> {documentStatusLabel(request.status)}</p>
        <p><span className="font-semibold">Last updated:</span> {when(request.updatedAt)}</p>
        {request.originalLanguage ? <p><span className="font-semibold">Languages:</span> {request.originalLanguage} to {request.targetLanguage}</p> : null}
        {request.instructions ? <p className="leading-6">{request.instructions}</p> : null}
      </section>
      {request.paymentStatus === "paid" ? <a href={`/api/documents/receipt/${request.id}`} className="text-sm font-semibold text-primary">Download payment receipt</a> : null}
      {request.paymentStatus !== "paid" ? <Link href={`/document-translation/pay/${request.id}`} className="text-sm font-semibold text-primary">Complete payment</Link> : null}
      {ready ? (
        <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Download centre</h2>
          {request.response ? <p className="text-sm leading-6">{request.response}</p> : null}
          {request.messages.map((item) => <p key={item.id} className="text-sm leading-6"><span className="font-semibold">{item.authorName || "SettlingIN"}:</span> {item.body}</p>)}
          {delivered.map((file) => (
            <a key={file.id} href={`/api/documents/files/${file.id}`} className="text-sm font-semibold text-primary">Preview or download {file.fileName}</a>
          ))}
        </section>
      ) : null}
    </div>
  );
}
