"use client";

import { useEffect, useState } from "react";

type ChatMessage = { id: string; role: string; name: string; body: string; createdAt: string };

export function RideChat({ jobId }: { jobId: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let stop = false;
    async function load() {
      const response = await fetch(`/api/ride-chat?id=${encodeURIComponent(jobId)}`);
      const body = (await response.json().catch(() => null)) as { messages?: ChatMessage[] } | null;
      if (!stop && body?.messages) setMessages(body.messages);
    }
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [jobId]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/ride-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: jobId, message: draft.trim() }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message || "The message could not be sent.");
      return;
    }
    setDraft("");
    const listed = await fetch(`/api/ride-chat?id=${encodeURIComponent(jobId)}`);
    const next = (await listed.json().catch(() => null)) as { messages?: ChatMessage[] } | null;
    if (next?.messages) setMessages(next.messages);
  }

  return (
    <section className="rounded-[1.5rem] border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">Chat</h2>
      <ol className="mt-4 grid max-h-72 gap-3 overflow-y-auto">
        {messages.length === 0 ? <li className="text-sm text-muted">No messages yet. Say hello to start the chat.</li> : messages.map((message) => (
          <li key={message.id} className="rounded-2xl bg-card px-4 py-3">
            <p className="text-xs font-semibold text-muted">{message.name}</p>
            <p className="mt-1 text-sm leading-6">{message.body}</p>
          </li>
        ))}
      </ol>
      <form onSubmit={(event) => void send(event)} className="mt-4 flex flex-wrap gap-2">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm" placeholder="Write a message" />
        <button type="submit" disabled={pending || !draft.trim()} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">{pending ? "Sending…" : "Send"}</button>
      </form>
      {error ? <p className="mt-2 text-sm font-semibold text-danger">{error}</p> : null}
    </section>
  );
}
