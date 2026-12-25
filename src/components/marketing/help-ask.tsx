"use client";

import { useState } from "react";
import { AssistantMarkdown } from "@/components/assistant/markdown";

type HelpReply = {
  content: string;
  followUps: string[];
};

async function askHelp(question: string): Promise<HelpReply> {
  const response = await fetch("/api/help/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  const body = (await response.json().catch(() => null)) as { message?: string; content?: string; followUps?: string[] } | null;
  if (!response.ok || !body?.content) throw new Error(body?.message || "The Help Centre could not answer just now.");
  return { content: body.content, followUps: body.followUps ?? [] };
}

export function HelpAsk() {
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState<HelpReply | null>(null);

  async function submit(next = question) {
    const text = next.trim();
    if (!text || pending) return;
    setPending(true);
    setError("");
    setQuestion(text);
    try {
      setReply(await askHelp(text));
    } catch (caught) {
      setReply(null);
      setError(caught instanceof Error ? caught.message : "The Help Centre could not answer just now.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mb-10 rounded-[1.5rem] border border-border bg-card p-5 md:p-6">
      <h2 className="text-2xl font-semibold">Ask the Help Centre</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Ask a settling-in question. The answer starts with a short reply, then the steps, official links, and what to do next.</p>
      <form
        className="mt-4 flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="sr-only" htmlFor="help-ask">Your question</label>
        <input
          id="help-ask"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="For example, do I need a provisional licence before the theory test?"
          className="min-h-12 flex-1 rounded-2xl border border-border bg-background px-4"
        />
        <button type="submit" disabled={pending || !question.trim()} className="min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          {pending ? "Answering…" : "Ask"}
        </button>
      </form>
      {error ? (
        <p className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {reply ? (
        <div className="mt-5 rounded-[1.25rem] border border-border bg-background p-4">
          <AssistantMarkdown content={reply.content} />
          {reply.followUps.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {reply.followUps.map((item) => (
                <button key={item} type="button" onClick={() => void submit(item)} className="rounded-full border border-border px-3 py-2 text-left text-sm font-semibold hover:bg-card">
                  {item}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
