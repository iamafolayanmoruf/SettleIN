"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { documentPriceLabel, documentServiceLabel } from "@/lib/documents/catalog";
import type { DocumentRequest } from "@/lib/documents/store";

export function DocumentPaymentPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sessionId = search.get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch(`/api/documents/requests/${params.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => undefined);
      }
      const response = await fetch(`/api/documents/requests/${params.id}`);
      if (response.status === 401) {
        router.replace(`/login?next=/document-translation/pay/${params.id}`);
        return;
      }
      const body = (await response.json()) as { request?: DocumentRequest; message?: string };
      if (!response.ok || !body.request) {
        setError(body.message || "That request could not be loaded.");
        return;
      }
      setRequest(body.request);
      if (body.request.paymentStatus === "paid") router.replace(`/document-translation/requests/${body.request.id}`);
    })();
  }, [params.id, router, search]);

  async function pay() {
    setPending(true);
    setError("");
    const response = await fetch("/api/documents/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: params.id }),
    });
    const body = (await response.json().catch(() => null)) as { mode?: string; url?: string; message?: string } | null;
    setPending(false);
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    setError(body?.message || "Card payment is not available right now. Your request stays Payment Pending.");
  }

  if (error && !request) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Pay {documentPriceLabel}</h1>
      <p className="text-sm leading-6">Request {request.reference}. {documentServiceLabel(request.serviceType)}.</p>
      <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Service fee {documentPriceLabel}</h2>
        <p className="text-sm leading-6">Your request will be assigned to our document specialists once your payment has been successfully received.</p>
        <Button type="button" disabled={pending} onClick={() => void pay()}>{pending ? "Starting payment…" : `Pay ${documentPriceLabel}`}</Button>
      </section>
      {search.get("cancelled") === "1" ? <p className="text-sm text-danger">Payment was cancelled. Your request stays Payment Pending.</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Link href="/document-translation/requests" className="text-sm font-semibold text-primary">My Document Requests</Link>
    </div>
  );
}
