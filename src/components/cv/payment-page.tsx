"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cvPriceLabel } from "@/lib/cv/catalog";
import type { CvRequest } from "@/lib/cv/store";

export function CvPaymentPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [request, setRequest] = useState<CvRequest | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [failed, setFailed] = useState(search.get("cancelled") === "1");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sessionId = search.get("session_id");
    void (async () => {
      if (sessionId) {
        const reconciled = await fetch(`/api/cv/requests/${params.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reconcile", sessionId }),
        });
        if (!reconciled.ok) setFailed(true);
      }
      const response = await fetch(`/api/cv/requests/${params.id}`);
      if (response.status === 401) {
        router.replace(`/login?next=/uk-cv-assistant/pay/${params.id}`);
        return;
      }
      const body = (await response.json()) as { request?: CvRequest; message?: string };
      if (!response.ok || !body.request) {
        setError(body.message || "That request could not be loaded.");
        return;
      }
      setRequest(body.request);
      if (body.request.paymentStatus === "paid") router.replace(`/uk-cv-assistant/requests/${body.request.id}`);
    })();
  }, [params.id, router, search]);

  async function pay() {
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/cv/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: params.id, agreed }),
    });
    const body = (await response.json().catch(() => null)) as { mode?: string; url?: string; message?: string } | null;
    setPending(false);
    if (body?.mode === "stripe" && body.url) {
      window.location.assign(body.url);
      return;
    }
    if (!response.ok || body?.mode === "unavailable") {
      setFailed(true);
      setError(body?.message || "Payment Unsuccessful");
      return;
    }
    setMessage(body?.message || "");
  }

  async function cancel() {
    await fetch(`/api/cv/requests/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "cancel" }),
    });
    router.push("/uk-cv-assistant/requests");
  }

  if (error && !request) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Pay {cvPriceLabel}</h1>
      <p className="text-sm leading-6">Request {request.reference}. Your request will only be processed after payment has been completed successfully.</p>
      {failed ? (
        <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Payment Unsuccessful</h2>
          <p className="text-sm leading-6">Unfortunately, we could not process your payment of £3.00. No money has been taken from your account. Please try again or use a different payment method.</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={!agreed || pending} onClick={() => { setFailed(false); void pay(); }}>Try Again</Button>
            <Button type="button" variant="secondary" disabled={!agreed || pending} onClick={() => { setFailed(false); void pay(); }}>Choose Another Payment Method</Button>
            <Button type="button" variant="ghost" onClick={() => void cancel()}>Cancel Request</Button>
          </div>
        </section>
      ) : null}
      <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Refund Policy</h2>
        <ul className="grid list-disc gap-2 pl-5 text-sm leading-6">
          <li>Refunds may be considered only if work on the CV has not yet started.</li>
          <li>Once the SettlingIn team has begun reviewing or preparing the CV, refunds will generally not be available because the service has already commenced.</li>
          <li>If a duplicate payment is made due to a system or user error, the duplicate payment will be reviewed and refunded where appropriate.</li>
          <li>If SettlingIn is unable to deliver the service for any reason, the user may be eligible for a full refund.</li>
        </ul>
        <label className="flex items-start gap-3 text-sm font-semibold">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-1" />
          I have read and agree to the UK CV Assistant Refund Policy.
        </label>
        <Button type="button" disabled={!agreed || pending} onClick={() => void pay()}>Pay {cvPriceLabel}</Button>
      </section>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Link href="/uk-cv-assistant/requests" className="text-sm font-semibold text-primary">My CV Requests</Link>
    </div>
  );
}
