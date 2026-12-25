"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { itSupportStatusLabel, poundsFromPence } from "@/lib/it-support/catalog";
import type { ItSupportRequest } from "@/lib/it-support/store";

function when(value: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function ItSupportRequestDetail() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const [request, setRequest] = useState<ItSupportRequest | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const sessionId = search.get("session_id");
    if (sessionId) {
      await fetch(`/api/it-support/requests/${params.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      }).catch(() => undefined);
    }
    const response = await fetch(`/api/it-support/requests/${params.id}`);
    const body = (await response.json()) as { request?: ItSupportRequest; message?: string };
    if (!response.ok || !body.request) {
      setError(body.message || "That request could not be loaded.");
      return;
    }
    setRequest(body.request);
  }

  useEffect(() => { void load(); }, [params.id]);

  async function act(payload: Record<string, unknown>) {
    const response = await fetch(`/api/it-support/requests/${params.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => null)) as { request?: ItSupportRequest; message?: string } | null;
    setNotice(body?.message || (response.ok ? "Saved." : "That could not be saved."));
    if (body?.request) setRequest(body.request);
  }

  async function payQuote(quoteId: string) {
    const response = await fetch("/api/it-support/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quoteId }),
    });
    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
    if (body?.url) {
      window.location.assign(body.url);
      return;
    }
    setNotice(body?.message || "The additional payment could not be started.");
  }

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;
  if (!request) return <p className="px-5 py-12 text-sm text-muted">Loading…</p>;

  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-12 md:px-8">
      <Link href="/remote-it-support/requests" className="text-sm font-semibold text-primary">My Remote IT Support Requests</Link>
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">{request.reference}</h1>
      {request.paymentStatus === "paid" ? <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm">Thank you for your payment. Your Remote IT Support request has been received and will be assigned to one of our IT specialists shortly.</p> : null}
      <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
        <p><span className="font-semibold">Device:</span> {request.deviceType} · {request.deviceBrand} {request.deviceModel}</p>
        <p><span className="font-semibold">Operating system:</span> {request.operatingSystem}</p>
        <p><span className="font-semibold">Device age:</span> {request.deviceAge}</p>
        <p><span className="font-semibold">Support method:</span> {request.supportMethod}</p>
        <p><span className="font-semibold">Payment status:</span> {request.paymentStatus === "paid" ? "Paid" : "Awaiting Payment"}</p>
        <p><span className="font-semibold">Current status:</span> {itSupportStatusLabel(request.status)}</p>
        <p><span className="font-semibold">Technician:</span> {request.technicianName || "Not assigned yet"}</p>
        <p><span className="font-semibold">Appointment:</span> {request.appointmentAt ? when(request.appointmentAt) : "Not scheduled yet"}</p>
        {request.sessionLink ? <p><span className="font-semibold">Session link:</span> <a href={request.sessionLink} className="font-semibold text-primary">{request.sessionLink}</a></p> : null}
        <p className="leading-6">{request.description}</p>
      </section>
      {request.paymentStatus === "paid" ? <a href={`/api/it-support/receipt/${request.id}`} className="text-sm font-semibold text-primary">Download payment receipt</a> : <Link href={`/remote-it-support/pay/${request.id}`} className="text-sm font-semibold text-primary">Complete payment</Link>}
      {request.workNotes ? <section className="rounded-[1.75rem] border border-border bg-surface p-6 text-sm leading-6"><h2 className="text-lg font-semibold">Technician notes</h2><p className="mt-2">{request.workNotes}</p></section> : null}
      {request.actionsTaken ? <section className="rounded-[1.75rem] border border-border bg-surface p-6 text-sm leading-6"><h2 className="text-lg font-semibold">Actions taken</h2><p className="mt-2">{request.actionsTaken}</p></section> : null}
      <section className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Files and guides</h2>
        {request.files.length === 0 ? <p className="text-sm text-muted">No files yet.</p> : request.files.map((file) => (
          <a key={file.id} href={`/api/it-support/files/${file.id}`} className="text-sm font-semibold text-primary">{file.kind === "guide" ? "Download guide" : "Download upload"} · {file.fileName}</a>
        ))}
      </section>
      {request.quotes.map((quote) => (
        <section key={quote.id} className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-6 text-sm">
          <h2 className="text-lg font-semibold">Additional work</h2>
          <p>{quote.description || quote.recommendation}</p>
          <p>Status: {quote.status}{quote.amountPence ? ` · ${poundsFromPence(quote.amountPence)}` : ""}</p>
          {quote.status === "quoted" ? <Button type="button" onClick={() => void payQuote(quote.id)}>Accept quotation and pay</Button> : null}
        </section>
      ))}
      {request.paymentStatus === "paid" ? (
        <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">Messages</h2>
          {request.messages.map((item) => <p key={item.id} className="text-sm leading-6"><span className="font-semibold">{item.authorName || item.authorRole}:</span> {item.body}</p>)}
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} className="rounded-2xl border border-border bg-background px-4 py-3 text-sm" />
          <Button type="button" onClick={() => void act({ action: "message", message }).then(() => setMessage(""))}>Send message</Button>
        </section>
      ) : null}
      {request.status === "awaiting_confirmation" ? <Button type="button" onClick={() => void act({ action: "confirm" })}>Confirm the support is complete</Button> : null}
      {request.status === "completed" || request.status === "closed" ? (
        <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold">Rate this service</h2>
          {request.rating ? <p className="text-sm">You rated this service {request.rating} out of 5.</p> : (
            <>
              <select value={rating} onChange={(event) => setRating(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm">
                {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
              <textarea value={comment} onChange={(event) => setComment(event.target.value)} rows={3} className="rounded-2xl border border-border bg-background px-4 py-3 text-sm" placeholder="Optional comment" />
              <Button type="button" onClick={() => void act({ action: "rate", rating: Number(rating), comment })}>Submit rating</Button>
            </>
          )}
        </section>
      ) : null}
      {notice ? <p className="text-sm">{notice}</p> : null}
    </div>
  );
}
