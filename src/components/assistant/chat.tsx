"use client";

import { Check, Copy, RefreshCw, Search, Sparkles, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AccountProfile } from "@/lib/auth/types";
import { starterPrompts } from "@/lib/assistant/types";
import { AssistantMarkdown } from "./markdown";
import { useAssistant } from "./use-assistant";

export function SettlingAssistant({ account, compact = false }: { account: AccountProfile; compact?: boolean }) {
  const chat = useAssistant(account);
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  const messages = chat.active?.messages ?? [];
  const messageCount = messages.length;
  const lastMessage = messages.at(-1)?.content ?? "";
  const visibleThreads = chat.threads.filter((thread) => {
    const haystack = `${thread.title} ${thread.messages.map((message) => message.content).join(" ")}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [messageCount]);

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const nearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 160;
    if (nearBottom) node.scrollTop = node.scrollHeight;
  }, [lastMessage, chat.pending]);

  async function copy(id: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const area = document.createElement("textarea");
      area.value = content;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(id);
    window.setTimeout(() => setCopied(""), 4000);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const text = draft;
    setDraft("");
    void chat.send(text);
  }

  return (
    <div className={compact ? "flex h-full min-h-0 flex-col" : "grid gap-4 lg:h-[calc(100dvh-8.5rem)] lg:grid-cols-[16rem_minmax(0,1fr)]"}>
      {compact ? null : (
        <aside className={`${historyOpen ? "grid" : "hidden"} min-w-0 content-start gap-3 overflow-hidden lg:grid lg:min-h-0`}>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-semibold tracking-[-0.03em]">SettlingAI</h1>
            <button type="button" onClick={chat.startNew} className="text-sm font-semibold text-primary">New</button>
          </div>
          <label className="relative">
            <span className="sr-only">Search conversations</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search conversations" className="min-h-11 w-full rounded-2xl border border-border bg-surface pr-3 pl-9 text-sm" />
          </label>
          <ul className="grid max-h-80 content-start gap-1 overflow-y-auto lg:max-h-none lg:min-h-0">
            {visibleThreads.length === 0 ? <li className="px-2 text-sm text-muted">No conversations yet.</li> : null}
            {visibleThreads.map((thread) => (
              <li key={thread.id} className="flex min-w-0 items-center gap-1">
                <button type="button" onClick={() => { chat.setActiveId(thread.id); setHistoryOpen(false); }} className={`min-h-11 min-w-0 flex-1 truncate rounded-2xl px-3 text-left text-sm font-semibold ${thread.id === chat.activeId ? "bg-lavender text-primary" : "hover:bg-card"}`}>
                  {thread.title}
                </button>
                <button type="button" aria-label={`Delete ${thread.title}`} onClick={() => chat.remove(thread.id)} className="grid h-11 w-11 place-items-center rounded-2xl text-muted hover:bg-card">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <section className="flex min-h-[32rem] flex-col rounded-[1.75rem] border border-border bg-surface lg:min-h-0">
        {compact ? null : (
          <Suspense fallback={null}>
            <PromptSeed onSend={chat.send} />
          </Suspense>
        )}
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          <p className="font-semibold">SettlingAI</p>
          {compact ? null : (
            <button type="button" className="ml-auto text-sm font-semibold text-primary lg:hidden" onClick={() => setHistoryOpen((value) => !value)}>
              {historyOpen ? "Hide history" : "History"}
            </button>
          )}
        </header>
        <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite">
          {messages.length === 0 ? (
            <div>
              <p className="text-lg font-semibold tracking-tight">Ask me about settling in the UK.</p>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted">I use SettlingIN guides and official pages. I am not a lawyer, doctor, bank, or employer, and I will say when I am not sure.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {starterPrompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => void chat.send(prompt)} className="rounded-full border border-border bg-background px-3 py-2 text-left text-sm font-semibold hover:bg-card">
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {messages.map((message) => (
            <article key={message.id} className={message.role === "user" ? "ml-auto max-w-[85%] rounded-[1.35rem] bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground" : "max-w-[95%] rounded-[1.35rem] border border-border bg-background px-4 py-3"}>
              {message.role === "assistant" ? (
                message.content ? <AssistantMarkdown content={message.content} /> : <Typing />
              ) : (
                <p>{message.content}</p>
              )}
              {message.role === "assistant" && message.content ? (
                <div className="mt-3 grid gap-2">
                  {message.sources?.length ? (
                    <ul className="flex flex-wrap gap-2">
                      {message.sources.map((source) => (
                        <li key={source.href}>
                          <a href={source.href} className="inline-flex min-h-9 items-center rounded-full bg-lavender px-3 text-xs font-semibold text-primary" {...(source.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                            {source.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="flex flex-wrap gap-1">
                    <button type="button" aria-label="Copy response" onClick={() => void copy(message.id, message.content)} className="inline-flex h-9 items-center gap-1 rounded-full px-2 text-xs font-semibold hover:bg-card">
                      {copied === message.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied === message.id ? "Copied" : "Copy"}
                    </button>
                    <button type="button" aria-label="Helpful" aria-pressed={message.feedback === "up"} onClick={() => chat.feedback(message.id, "up")} className={`grid h-9 w-9 place-items-center rounded-full hover:bg-card ${message.feedback === "up" ? "text-primary" : ""}`}>
                      <ThumbsUp className="h-4 w-4" />
                    </button>
                    <button type="button" aria-label="Not helpful" aria-pressed={message.feedback === "down"} onClick={() => chat.feedback(message.id, "down")} className={`grid h-9 w-9 place-items-center rounded-full hover:bg-card ${message.feedback === "down" ? "text-primary" : ""}`}>
                      <ThumbsDown className="h-4 w-4" />
                    </button>
                    {message.id === messages.at(-1)?.id ? (
                      <button type="button" aria-label="Regenerate response" onClick={chat.regenerate} className="grid h-9 w-9 place-items-center rounded-full hover:bg-card">
                        <RefreshCw className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
          {messages.at(-1)?.role === "assistant" && messages.at(-1)?.followUps?.length && !chat.pending ? (
            <div className="flex flex-wrap gap-2">
              {messages.at(-1)?.followUps?.map((prompt) => (
                <button key={prompt} type="button" onClick={() => void chat.send(prompt)} className="rounded-full border border-border px-3 py-2 text-sm font-semibold hover:bg-card">
                  {prompt}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {chat.error ? <p className="px-4 text-sm text-danger">{chat.error}</p> : null}
        <form onSubmit={submit} className="flex gap-2 border-t border-border p-3">
          <label className="sr-only" htmlFor={compact ? "assistant-dock-input" : "assistant-input"}>Message SettlingAI</label>
          <input
            id={compact ? "assistant-dock-input" : "assistant-input"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about arriving, work, a home, or a GP"
            className="min-h-12 flex-1 rounded-2xl border border-border bg-background px-4 text-sm"
          />
          <button type="submit" disabled={chat.pending || !draft.trim()} className="min-h-12 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            Send
          </button>
        </form>
      </section>
    </div>
  );
}

function PromptSeed({ onSend }: { onSend: (text: string) => void }) {
  const search = useSearchParams();
  const router = useRouter();
  const seeded = useRef(false);

  useEffect(() => {
    const prompt = search.get("q");
    if (!prompt || seeded.current) return;
    seeded.current = true;
    const stamp = `settlingin-assistant-seed:${prompt}`;
    if (!sessionStorage.getItem(stamp)) {
      sessionStorage.setItem(stamp, "1");
      void onSend(prompt);
    }
    router.replace("/dashboard/assistant");
  }, [onSend, router, search]);

  return null;
}

function Typing() {
  return (
    <p className="flex gap-1 py-1" aria-label="SettlingAI is writing">
      <span className="h-2 w-2 animate-pulse rounded-full bg-muted" />
      <span className="h-2 w-2 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
      <span className="h-2 w-2 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
    </p>
  );
}
