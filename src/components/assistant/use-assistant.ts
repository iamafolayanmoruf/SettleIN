"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AccountProfile } from "@/lib/auth/types";
import { moveContext, persistThread, readThreads, syncThreads, writeThreads, type StoredMessage, type StoredSource, type StoredThread } from "@/lib/assistant/store";

function titleFrom(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
}

export function useAssistant(account: AccountProfile) {
  const [threads, setThreads] = useState<StoredThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const threadsRef = useRef<StoredThread[]>([]);
  threadsRef.current = threads;

  const remember = useCallback((next: StoredThread[]) => {
    setThreads(writeThreads(account.email, next));
  }, [account.email]);

  useEffect(() => {
    let cancelled = false;
    void syncThreads(account.email).then((loaded) => {
      if (cancelled) return;
      setThreads(loaded);
      setActiveId((current) => current ?? loaded[0]?.id ?? null);
    });
    function refresh() {
      setThreads(readThreads(account.email));
    }
    window.addEventListener("settlingin-assistant", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("settlingin-assistant", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [account.email]);

  const active = threads.find((thread) => thread.id === activeId) ?? null;

  const send = useCallback(async (text: string, existingId?: string) => {
    const question = text.trim();
    if (!question || pending) return;
    setError("");
    const now = new Date().toISOString();
    const threadId = existingId ?? activeId ?? crypto.randomUUID();
    const base = threadsRef.current.find((thread) => thread.id === threadId) ?? { id: threadId, title: titleFrom(question), updatedAt: now, messages: [] };
    const userMessage: StoredMessage = { id: crypto.randomUUID(), role: "user", content: question, createdAt: now };
    const assistantId = crypto.randomUUID();
    const draft: StoredThread = {
      ...base,
      title: base.messages.length ? base.title : titleFrom(question),
      updatedAt: now,
      messages: [...base.messages, userMessage, { id: assistantId, role: "assistant", content: "", createdAt: now }],
    };
    const nextThreads = [draft, ...threadsRef.current.filter((thread) => thread.id !== threadId)];
    remember(nextThreads);
    setActiveId(threadId);
    setPending(true);
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: draft.messages.filter((message) => message.role === "user" || message.content).map((message) => ({ role: message.role, content: message.content || question })),
          profile: moveContext(),
        }),
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message || "SettlingAI could not answer just now.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let working = nextThreads;
      let buffer = "";
      let content = "";
      let sources: StoredSource[] = [];
      let followUps: string[] = [];
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const event = JSON.parse(line.slice(6)) as { type: string; text?: string; sources?: StoredSource[]; followUps?: string[] };
          if (event.type === "token" && event.text) content += event.text;
          if (event.type === "done") {
            sources = event.sources ?? [];
            followUps = event.followUps ?? [];
          }
        }
        const streaming = content;
        working = working.map((thread) => (thread.id === threadId ? { ...thread, messages: thread.messages.map((message) => (message.id === assistantId ? { ...message, content: streaming } : message)) } : thread));
        setThreads(working);
      }
      const finishedAt = new Date().toISOString();
      working = working.map((thread) => (
        thread.id === threadId
          ? { ...thread, updatedAt: finishedAt, messages: thread.messages.map((message) => (message.id === assistantId ? { ...message, content, sources, followUps } : message)) }
          : thread
      ));
      threadsRef.current = working;
      setThreads(writeThreads(account.email, working));
      const thread = working.find((item) => item.id === threadId);
      if (thread) persistThread(thread);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "SettlingAI could not answer just now.";
      setError(message);
      const saved = threadsRef.current.map((thread) => (
        thread.id === threadId
          ? { ...thread, messages: thread.messages.map((item) => (item.id === assistantId && !item.content ? { ...item, content: message } : item)) }
          : thread
      ));
      threadsRef.current = saved;
      setThreads(writeThreads(account.email, saved));
    } finally {
      setPending(false);
    }
  }, [account.email, activeId, pending, remember]);

  function regenerate() {
    if (!active || pending) return;
    const history = [...active.messages];
    const last = history.at(-1);
    if (last?.role !== "assistant") return;
    history.pop();
    const question = [...history].reverse().find((message) => message.role === "user");
    if (!question) return;
    const trimmed: StoredThread = { ...active, messages: history.slice(0, -1), updatedAt: new Date().toISOString() };
    const next = [trimmed, ...threads.filter((thread) => thread.id !== active.id)];
    threadsRef.current = next;
    remember(next);
    void send(question.content, active.id);
  }

  function feedback(messageId: string, rating: "up" | "down") {
    if (!active) return;
    const updated: StoredThread = {
      ...active,
      messages: active.messages.map((message) => (message.id === messageId ? { ...message, feedback: rating } : message)),
    };
    remember(threads.map((thread) => (thread.id === active.id ? updated : thread)));
    persistThread(updated);
    void fetch("/api/assistant/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ threadId: active.id, messageId, rating }),
    }).catch(() => undefined);
  }

  function startNew() {
    setActiveId(null);
    setError("");
  }

  function remove(id: string) {
    const next = threads.filter((thread) => thread.id !== id);
    remember(next);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
    void fetch(`/api/assistant/threads?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
  }

  return { threads, active, activeId, setActiveId, pending, error, send, regenerate, feedback, startNew, remove };
}
