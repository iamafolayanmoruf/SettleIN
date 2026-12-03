export type StoredSource = { label: string; href: string };

export type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: StoredSource[];
  followUps?: string[];
  feedback?: "up" | "down";
  createdAt: string;
};

export type StoredThread = {
  id: string;
  title: string;
  updatedAt: string;
  messages: StoredMessage[];
};

function key(email: string) {
  return `settlingin-assistant:${email.toLowerCase()}`;
}

export function readThreads(email: string): StoredThread[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key(email)) || "") as StoredThread[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeThreads(email: string, threads: StoredThread[]) {
  const next = threads.slice(0, 30);
  localStorage.setItem(key(email), JSON.stringify(next));
  window.dispatchEvent(new Event("settlingin-assistant"));
  return next;
}

export function moveContext() {
  if (typeof window === "undefined") return { city: "", airport: "", reason: "" };
  try {
    const draft = JSON.parse(localStorage.getItem("settlein-onboarding-v1") || "") as { city?: string; cityOther?: string; airport?: string; airportOther?: string; reason?: string };
    return {
      city: draft.city === "Other" ? draft.cityOther || "" : draft.city || "",
      airport: draft.airport === "Other" ? draft.airportOther || "" : draft.airport || "",
      reason: draft.reason || "",
    };
  } catch {
    return { city: "", airport: "", reason: "" };
  }
}

export async function syncThreads(email: string) {
  const local = readThreads(email);
  const response = await fetch("/api/assistant/threads").catch(() => null);
  if (!response?.ok) return local;
  const body = (await response.json().catch(() => null)) as { threads?: StoredThread[] } | null;
  const remote = body?.threads ?? [];
  const byId = new Map<string, StoredThread>();
  for (const thread of [...remote, ...local]) {
    const current = byId.get(thread.id);
    if (!current || current.updatedAt < thread.updatedAt) byId.set(thread.id, thread);
  }
  const merged = [...byId.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)).slice(0, 30);
  localStorage.setItem(key(email), JSON.stringify(merged));
  return merged;
}

export function persistThread(thread: StoredThread) {
  void fetch("/api/assistant/threads", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(thread),
  }).catch(() => undefined);
}
