"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ItSupportScope } from "@/components/it-support/scope";
import { Button } from "@/components/ui/button";
import { itSupportAcknowledgement, itSupportPriceLabel } from "@/lib/it-support/catalog";
import type { ItSupportRequest } from "@/lib/it-support/store";

export function ItSupportPaymentPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [request, setRequest] = useState<ItSupportRequest | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sessionId = search.get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch(`/api/it-support/requests/${params.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => undefined);
      }
      const response = await fetch(`/api/it-support/requests/${params.id}`);
      if (response.status === 401) {
        router.replace(`/login?next=/remote-it-support/pay/${params.id}`);
        return;
      }
      const body = (await response.json()) as { request?: ItSupportRequest; message?: string };
      if (!response.ok || !body.request) {
        setError(body.message || "That request could not be loaded.");
        return;
      }
      setRequest(body.request);
      setAcknowledged(body.request.scopeAcknowledged);
      if (body.request.paymentStatus === "paid") router.replace(`/remote-it-support/requests/${body.request.id}`);
    })();
  }, [params.id, router, search]);

  async function pay() {
    if (!acknowledged) {
      setError("Confirm the £20 service scope before paying.");
      return;
    }
    setPending(true);
    setError("");
    const response = await fetch("/api/it-support/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: params.id, acknowledged: true }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    setPending(false);
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    setError(body?.message || "Card payment is not available right now. Your request stays Awaiting Payment.");
  }

  if (error && !request) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Pay {itSupportPriceLabel}</h1>
      <p className="text-sm leading-6">Support Request ID {request.reference}. {request.deviceType}.</p>
      <ItSupportScope />
      <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Service fee {itSupportPriceLabel}</h2>
        <p className="text-sm leading-6">Your request will only be assigned to an IT Support Specialist after your payment has been successfully verified.</p>
        <label className="flex items-start gap-3 text-sm leading-6">
          <input type="checkbox" className="mt-1" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
          <span>{itSupportAcknowledgement}</span>
        </label>
        <Button type="button" disabled={pending || !acknowledged} onClick={() => void pay()}>{pending ? "Starting payment…" : `Pay ${itSupportPriceLabel}`}</Button>
      </section>
      {search.get("cancelled") === "1" ? <p className="text-sm text-danger">Payment was cancelled. Your request stays Awaiting Payment.</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Link href="/remote-it-support/requests" className="text-sm font-semibold text-primary">My Remote IT Support Requests</Link>
    </div>
  );
}
