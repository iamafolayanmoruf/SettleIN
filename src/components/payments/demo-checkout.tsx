"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { demoPaymentMethods } from "@/lib/payments/catalog";

function money(pence: number) {
  return `£${(pence / 100).toFixed(2)}`;
}

export function DemoCheckout() {
  const search = useSearchParams();
  const router = useRouter();
  const paymentId = search.get("payment") ?? "";
  const successUrl = search.get("success") ?? "/dashboard/payments";
  const cancelUrl = search.get("cancel") ?? "/dashboard/payments";
  const [service, setService] = useState("");
  const [amountPence, setAmountPence] = useState(0);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("card");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!paymentId) return;
    void fetch(`/api/payments/demo?payment=${encodeURIComponent(paymentId)}`).then(async (response) => {
      const body = (await response.json().catch(() => null)) as { payment?: { service: string; amountPence: number; status: string; reference: string }; message?: string } | null;
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/pay/demo?${search.toString()}`)}`);
        return;
      }
      if (!response.ok || !body?.payment) {
        setMessage(body?.message || "That payment could not be opened.");
        return;
      }
      if (body.payment.status === "paid") {
        window.location.assign(successUrl);
        return;
      }
      setService(body.payment.service);
      setAmountPence(body.payment.amountPence);
      setReference(body.payment.reference);
    });
  }, [paymentId, router, search, successUrl]);

  async function pay() {
    setPending(true);
    setMessage("");
    const response = await fetch("/api/payments/demo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ paymentId, method, successUrl }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    setPending(false);
    if (!response.ok || !body?.url) {
      setMessage(body?.message || "The demo payment could not be completed.");
      return;
    }
    window.location.assign(body.url);
  }

  return (
    <div className="mx-auto grid max-w-xl gap-6 px-5 py-12">
      <header>
        <p className="text-sm font-semibold text-primary">Demo payment</p>
        <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.04em]">Choose how to pay.</h1>
        <p className="mt-3 text-sm leading-6 text-muted">This is a demo. You can use any payment method below. No money is taken and no card is charged.</p>
      </header>
      <section className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-6">
        <p className="text-sm text-muted">{service || "Payment"}</p>
        <p className="text-3xl font-semibold">{amountPence ? money(amountPence) : "—"}</p>
        {reference ? <p className="text-sm text-muted">Reference {reference}</p> : null}
        <div className="grid gap-2">
          {demoPaymentMethods.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMethod(item.id)}
              className={`rounded-2xl border px-4 py-3 text-left text-sm font-semibold ${method === item.id ? "border-primary bg-lavender" : "border-border bg-card"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {method === "card" ? (
          <div className="grid gap-2 text-sm">
            <input readOnly value="4242 4242 4242 4242" className="h-11 rounded-xl border border-border bg-background px-3" aria-label="Demo card number" />
            <div className="grid grid-cols-2 gap-2">
              <input readOnly value="12/30" className="h-11 rounded-xl border border-border bg-background px-3" aria-label="Demo expiry" />
              <input readOnly value="123" className="h-11 rounded-xl border border-border bg-background px-3" aria-label="Demo security code" />
            </div>
          </div>
        ) : null}
        {message ? <p className="text-sm text-danger">{message}</p> : null}
        <Button type="button" disabled={pending || !amountPence} onClick={() => void pay()}>{pending ? "Completing demo payment…" : `Pay ${amountPence ? money(amountPence) : ""} with ${demoPaymentMethods.find((item) => item.id === method)?.label}`}</Button>
        <button type="button" className="text-sm font-semibold text-primary" onClick={() => window.location.assign(cancelUrl)}>Cancel</button>
      </section>
    </div>
  );
}
