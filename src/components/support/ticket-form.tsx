"use client";

import { useState } from "react";
import { MyServiceRequests } from "@/components/requests/mine";
import type { AccountProfile } from "@/lib/auth/types";

export function SupportTickets({ account }: { account: AccountProfile }) {
  const name = [account.firstName, account.otherName, account.lastName].filter(Boolean).join(" ") || account.email;
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setNotice("");
    const response = await fetch("/api/support/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, message }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setNotice(body?.message || "The ticket could not be sent.");
      return;
    }
    setSubject("");
    setMessage("");
    setNotice(body?.message || "Ticket sent. The support team will reply in a few minutes.");
    setRevision((value) => value + 1);
  }

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Open Ticket</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Send a ticket to the support team. Your name and email come from your account, and the reply arrives in this chat.</p>
      </header>
      <form onSubmit={(event) => void submit(event)} className="grid gap-4 rounded-[1.5rem] border border-border bg-surface p-5">
        <label className="grid gap-1 text-sm font-medium">Name
          <input value={name} readOnly className="min-h-12 rounded-xl border border-border bg-card px-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Email
          <input value={account.email} readOnly className="min-h-12 rounded-xl border border-border bg-card px-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Subject
          <input value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={120} className="min-h-12 rounded-xl border border-border bg-background px-3" placeholder="What do you need help with?" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} required maxLength={2000} className="min-h-32 rounded-xl border border-border bg-background px-3 py-2" placeholder="Tell the support team what you need" />
        </label>
        {notice ? <p className="text-sm leading-6">{notice}</p> : null}
        <button type="submit" disabled={pending} className="min-h-12 w-fit rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Sending…" : "Send ticket"}</button>
      </form>
      <MyServiceRequests key={revision} kind="support" />
    </div>
  );
}
