"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { documentServiceLabel, documentStatusLabel } from "@/lib/documents/catalog";
import type { DocumentRequest } from "@/lib/documents/store";

function when(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export function MyDocumentRequests() {
  const [requests, setRequests] = useState<DocumentRequest[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/documents/requests").then(async (response) => {
      const body = (await response.json()) as { requests?: DocumentRequest[]; message?: string };
      if (!response.ok) {
        setError(body.message || "Sign in to see your document requests.");
        return;
      }
      setRequests(body.requests ?? []);
    });
  }, []);

  if (error) return <p className="px-5 py-12 text-sm">{error} <Link href="/login?next=/document-translation/requests" className="font-semibold text-primary">Sign in</Link></p>;
  if (!requests) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-4xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">My Document Requests</h1>
      {requests.length === 0 ? <p className="text-sm text-muted">You have not sent a document request yet.</p> : (
        <ul className="grid gap-3">
          {requests.map((item) => (
            <li key={item.id} className="grid gap-2 rounded-2xl border border-border bg-surface p-4 text-sm">
              <p className="font-semibold">{item.reference} · {item.documentTitle}</p>
              <p>{documentServiceLabel(item.serviceType)} · {item.documentType}</p>
              <p>Submitted {when(item.createdAt)} · Updated {when(item.updatedAt)}</p>
              <p>Payment: {item.paymentStatus === "paid" ? "Paid" : "Payment Pending"} · Status: {documentStatusLabel(item.status)}</p>
              <div className="flex gap-4">
                <Link href={`/document-translation/requests/${item.id}`} className="font-semibold text-primary">View request</Link>
                {item.paymentStatus !== "paid" ? <Link href={`/document-translation/pay/${item.id}`} className="font-semibold text-primary">Complete payment</Link> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Link href="/document-translation" className="text-sm font-semibold text-primary">Submit another request</Link>
    </div>
  );
}
