"use client";

import { useEffect, useState } from "react";
import { CategoryDesk } from "@/components/admin/category-desk";

type Payment = { id: string; email: string; fullName: string; amountPence: number; status: string; createdAt: string };
type Code = { id: string; code: string; userId: string; paymentId: string; usedAt: string };
type Update = { id: string; title: string; body: string };

function pounds(pence: number) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(pence / 100);
}

export function SponsorshipDesk() {
  const [price, setPrice] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [codes, setCodes] = useState<Code[]>([]);
  const [updates, setUpdates] = useState<Update[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch("/api/admin/sponsorship");
    const data = (await response.json()) as { pricePence?: number; payments?: Payment[]; codes?: Code[]; updates?: Update[]; message?: string };
    if (!response.ok) {
      setMessage(data.message || "This desk could not be loaded.");
      return;
    }
    setPrice(data.pricePence ? String(data.pricePence / 100) : "");
    setPayments(data.payments ?? []);
    setCodes(data.codes ?? []);
    setUpdates(data.updates ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function act(payload: Record<string, string>) {
    setMessage("");
    const response = await fetch("/api/admin/sponsorship", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json().catch(() => null)) as { message?: string; code?: string } | null;
    setMessage(data?.code ? `Give this code to the member: ${data.code}` : data?.message || (response.ok ? "Saved." : "That could not be saved."));
    await load();
  }

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Remote Software Engineer</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Set the premium price, confirm payment, then give the member a code. Each code works once.</p>
      </header>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void act({ action: "price", price }); }}>
        <label className="grid gap-1 text-sm font-semibold">Price in pounds
          <input value={price} onChange={(event) => setPrice(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" inputMode="decimal" />
        </label>
        <button type="submit" className="h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Save price</button>
      </form>
      {message ? <p className="text-sm font-medium">{message}</p> : null}
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Payments</h2>
        {payments.length === 0 ? <p className="text-sm text-muted">No premium payments yet.</p> : payments.map((payment) => (
          <article key={payment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
            <div>
              <p className="font-semibold">{payment.fullName || payment.email}</p>
              <p className="text-sm text-muted">{payment.email} · {pounds(payment.amountPence)} · {payment.status === "paid" ? "Paid" : "Waiting for payment"}</p>
            </div>
            <div className="flex gap-2">
              {payment.status !== "paid" ? <button type="button" className="h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => void act({ action: "paid", paymentId: payment.id })}>Mark paid</button> : null}
              {payment.status === "paid" ? <button type="button" className="h-10 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground" onClick={() => void act({ action: "code", paymentId: payment.id })}>Give code</button> : null}
            </div>
          </article>
        ))}
      </section>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Codes</h2>
        {codes.length === 0 ? <p className="text-sm text-muted">No codes have been given yet.</p> : codes.map((item) => (
          <p key={item.id} className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm">{item.code} · {item.usedAt ? "Used" : "Not used yet"}</p>
        ))}
      </section>
      <form className="grid max-w-xl gap-3" onSubmit={(event) => { event.preventDefault(); void act({ action: "update", title, body }); setTitle(""); setBody(""); }}>
        <h2 className="text-lg font-semibold">Post a job sponsorship update</h2>
        <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} placeholder="Update" rows={4} className="rounded-xl border border-border bg-background px-3 py-2 text-sm" />
        <button type="submit" className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Post update</button>
      </form>
      {updates.length ? <ul className="grid gap-2">{updates.map((item) => <li key={item.id} className="text-sm"><span className="font-semibold">{item.title}</span> · {item.body}</li>)}</ul> : null}
      <CategoryDesk kind="remote_software" />
    </div>
  );
}
