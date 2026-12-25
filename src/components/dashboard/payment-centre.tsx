"use client";

import { useEffect, useState } from "react";
import { paymentServiceLabel, paymentStatusLabel } from "@/lib/payments/catalog";
import type { PlatformPayment } from "@/lib/payments/store";

export function PaymentCentre() {
  const [payments, setPayments] = useState<PlatformPayment[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/payments");
    const body = (await response.json()) as { payments?: PlatformPayment[]; message?: string };
    if (!response.ok) {
      setError(body.message || "Payments could not be loaded.");
      return;
    }
    setPayments(body.payments ?? []);
  }

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch("/api/payments/reconcile-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        }).catch(() => undefined);
      }
      await load();
    })();
  }, []);

  async function act(paymentId: string, action: "retry" | "refund") {
    setMessage("");
    setError("");
    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, action }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    if (!response.ok) {
      const text = body?.message || "That payment could not be updated.";
      if (text.includes("Payment Pending")) setMessage(text);
      else setError(text);
      return;
    }
    setMessage(body?.message || "Saved.");
    await load();
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Payments</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">See every SettlingIN payment, download receipts, retry a payment, and request an eligible refund.</p>
      </header>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      {payments.length === 0 ? <p className="text-sm text-muted">No payments yet.</p> : payments.map((item) => (
        <article key={item.id} className="rounded-2xl border border-border bg-surface p-4 text-sm">
          <p className="font-semibold">{paymentServiceLabel(item.service)} · {paymentStatusLabel(item.status)}</p>
          <p className="text-muted">£{(item.amountPence / 100).toFixed(2)} {item.currency.toUpperCase()} · {item.paymentReference}</p>
          <p className="text-muted">Request {item.requestId} · {item.receiptNumber ? `Receipt ${item.receiptNumber}` : "Receipt available after verification"}</p>
          {item.refundStatus ? <p className="text-muted">Refund {item.refundStatus.replaceAll("_", " ")}</p> : null}
          <div className="mt-3 flex flex-wrap gap-3">
            {item.status === "paid" || item.receiptNumber ? <a className="font-semibold text-primary" href={`/api/payments/receipt?id=${encodeURIComponent(item.id)}`}>Download receipt</a> : null}
            {item.status !== "paid" && !item.status.startsWith("refund") && !item.status.startsWith("chargeback") ? <button type="button" className="font-semibold text-primary" onClick={() => void act(item.id, "retry")}>Retry payment</button> : null}
            {item.status === "paid" && !item.refundStatus ? <button type="button" className="font-semibold text-primary" onClick={() => void act(item.id, "refund")}>Request refund</button> : null}
          </div>
        </article>
      ))}
    </div>
  );
}
