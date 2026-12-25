"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Payment = { id: string; amountPence: number; status: string };
type Update = { id: string; title: string; body: string; createdAt: string };

export function RemoteSoftwareEngineer({ serviceName = "Remote Software Engineer", returnPath = "/remote-software-engineer" }: { serviceName?: string; returnPath?: string }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [priceLabel, setPriceLabel] = useState("");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [asked, setAsked] = useState(false);
  const [code, setCode] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function load() {
    const response = await fetch("/api/sponsorship");
    if (response.status === 401) {
      setSignedIn(false);
      return;
    }
    const body = (await response.json()) as { priceLabel?: string; payment?: Payment | null; unlocked?: boolean; updates?: Update[]; message?: string };
    setSignedIn(true);
    setPriceLabel(body.priceLabel ?? "");
    setPayment(body.payment ?? null);
    setUnlocked(Boolean(body.unlocked));
    setUpdates(body.updates ?? []);
  }

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get("session_id");
    void (async () => {
      if (sessionId) {
        await fetch("/api/sponsorship/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
      }
      await load();
    })();
  }, []);

  async function startPayment() {
    setPending(true);
    setError("");
    setMessage("");
    const started = await fetch("/api/sponsorship", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pay" }),
    });
    const startedBody = (await started.json().catch(() => null)) as { message?: string; priceLabel?: string } | null;
    if (!started.ok) {
      setPending(false);
      setError(startedBody?.message ?? "The payment could not be started.");
      return;
    }
    const checkout = await fetch("/api/sponsorship/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnPath }),
    });
    const checkoutBody = (await checkout.json().catch(() => null)) as { mode?: string; url?: string; message?: string } | null;
    setPending(false);
    if (checkoutBody?.mode === "stripe" && checkoutBody.url) {
      window.location.assign(checkoutBody.url);
      return;
    }
    setMessage(checkoutBody?.message || `Pay ${startedBody?.priceLabel || priceLabel}. After payment, SettlingIN will give you a code.`);
    await load();
  }

  async function redeem() {
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/sponsorship", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "redeem", code }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message ?? "That code could not be used.");
      return;
    }
    setCode("");
    setMessage("Code accepted. You can now see job sponsorship updates.");
    await load();
  }

  async function sendRequest(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const response = await fetch("/api/sponsorship", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", city, notes }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message ?? "The request could not be saved.");
      return;
    }
    setCity("");
    setNotes("");
    setMessage("Request received. Support will follow up on your remote software engineer search.");
  }

  if (signedIn === null) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;
  if (!signedIn) {
    return (
      <div className="mx-auto max-w-xl px-5 py-12">
        <p className="text-sm leading-6">Sign in to open {serviceName}.</p>
        <Link href={`/login?next=${returnPath}`} className="mt-4 inline-flex text-sm font-semibold text-primary">Sign in</Link>
      </div>
    );
  }

  if (unlocked) {
    return (
      <div className="mx-auto grid max-w-3xl gap-8 px-5 py-12 md:px-8">
        <section className="grid gap-3">
          <h2 className="text-xl font-semibold">Job sponsorship updates</h2>
          {updates.length === 0 ? <p className="text-sm text-muted">No sponsorship update has been posted yet.</p> : updates.map((item) => (
            <article key={item.id} className="rounded-2xl border border-border bg-surface p-4">
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
            </article>
          ))}
        </section>
        <form onSubmit={sendRequest} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Ask for remote software engineer support</h2>
          <label className="grid gap-1 text-sm font-semibold">City
            <input value={city} onChange={(event) => setCity(event.target.value)} className="min-h-12 rounded-2xl border border-border bg-background px-4 font-normal" required minLength={2} />
          </label>
          <label className="grid gap-1 text-sm font-semibold">What you need
            <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={4} className="rounded-2xl border border-border bg-background px-4 py-3 font-normal" />
          </label>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {message ? <p className="text-sm text-primary">{message}</p> : null}
          <Button type="submit" disabled={pending}>Send request</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-xl gap-5 px-5 py-12 md:px-8">
      <p className="text-sm leading-6 text-muted">{serviceName} is for premium users. Job sponsorship updates open after payment and a one-time code.</p>
      <Button type="button" onClick={() => setAsked(true)}>Get Job sponsorship Update</Button>
      {asked ? (
        <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Premium access</h2>
          <p className="text-sm leading-6">
            {priceLabel ? `Pay ${priceLabel} to continue. After you pay, SettlingIN will give you a code. The code can be used once.` : "The price has not been set yet. Please check again later."}
          </p>
          {priceLabel && payment?.status !== "paid" ? <Button type="button" disabled={pending} onClick={() => void startPayment()}>Pay {priceLabel}</Button> : null}
          {payment?.status === "paid" ? <p className="text-sm leading-6">Payment received. Enter the code SettlingIN gives you.</p> : null}
          {payment?.status === "awaiting_payment" ? <p className="text-sm leading-6">Your payment of {priceLabel} is waiting to be confirmed. After it is confirmed, you will receive a code.</p> : null}
          <label className="grid gap-1 text-sm font-semibold">Code
            <input value={code} onChange={(event) => setCode(event.target.value)} className="min-h-12 rounded-2xl border border-border bg-background px-4 font-normal uppercase" placeholder="RSE-XXXX-XXXX" />
          </label>
          <Button type="button" disabled={pending || code.trim().length < 4} onClick={() => void redeem()}>Use code</Button>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {message ? <p className="text-sm text-primary">{message}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
