"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { currentAccount } from "@/lib/auth/client";
import { getSupabase } from "@/lib/supabase/browser";
import type { UserNotification } from "@/lib/notifications/types";

type Toast = { id: string; title: string; body: string };

type NotificationState = {
  signedIn: boolean;
  notifications: UserNotification[];
  unread: number;
  ring: number;
  toast: Toast | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  keep: (id: string, kept: boolean) => Promise<void>;
  remove: (ids: string[]) => Promise<void>;
  removeRead: () => Promise<void>;
  dismissToast: () => void;
};

const NotificationContext = createContext<NotificationState | null>(null);

async function loadNotifications() {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok) return [] as UserNotification[];
  const body = (await response.json()) as { notifications?: UserNotification[] };
  return body.notifications ?? [];
}

async function act(payload: Record<string, unknown>) {
  await fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [signedIn, setSignedIn] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [ring, setRing] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const known = useRef<Set<string>>(new Set());
  const primed = useRef(false);

  const apply = useCallback((next: UserNotification[], announce: boolean) => {
    const fresh = next.filter((item) => !item.read && !known.current.has(item.id));
    known.current = new Set(next.map((item) => item.id));
    setNotifications(next);
    if (announce && primed.current && fresh[0]) {
      setRing((value) => value + 1);
      setToast({ id: fresh[0].id, title: fresh[0].title, body: fresh[0].preview });
    }
    primed.current = true;
  }, []);

  const refresh = useCallback(async () => {
    const account = await currentAccount();
    if (!account) {
      setSignedIn(false);
      setNotifications([]);
      known.current = new Set();
      primed.current = false;
      return;
    }
    setSignedIn(true);
    const next = await loadNotifications();
    if (next) apply(next, true);
  }, [apply]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 8000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    if (!signedIn) return;
    const supabase = getSupabase();
    if (!supabase) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    void supabase.auth.getUser().then(({ data }) => {
      const userId = data.user?.id;
      if (!userId) return;
      channel = supabase
        .channel(`account-notices-${userId}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "account_notices", filter: `account_id=eq.${userId}` }, () => {
          void refresh();
        })
        .subscribe();
    });
    return () => {
      if (channel) void supabase.removeChannel(channel);
    };
  }, [signedIn, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const markRead = useCallback(async (id: string) => {
    setNotifications((current) => current.map((item) => (item.id === id ? { ...item, read: true } : item)));
    await act({ action: "read", id });
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    await act({ action: "read-all" });
  }, []);

  const keep = useCallback(async (id: string, kept: boolean) => {
    setNotifications((current) => current.map((item) => (item.id === id ? { ...item, kept } : item)));
    await act({ action: "keep", id, kept });
  }, []);

  const remove = useCallback(async (ids: string[]) => {
    setNotifications((current) => current.filter((item) => !ids.includes(item.id)));
    await act({ action: "delete", ids });
  }, []);

  const removeRead = useCallback(async () => {
    setNotifications((current) => current.filter((item) => !item.read || item.kept));
    await act({ action: "delete-read" });
  }, []);

  const value = useMemo<NotificationState>(() => ({
    signedIn,
    notifications,
    unread: notifications.filter((item) => !item.read).length,
    ring,
    toast,
    refresh,
    markRead,
    markAllRead,
    keep,
    remove,
    removeRead,
    dismissToast: () => setToast(null),
  }), [signedIn, notifications, ring, toast, refresh, markRead, markAllRead, keep, remove, removeRead]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="fixed right-4 bottom-4 z-[80] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border bg-surface p-4 shadow-[0_24px_60px_-28px_rgba(16,35,58,0.55)]" role="status">
          <p className="text-xs font-semibold tracking-wide text-primary uppercase">New notification</p>
          <p className="mt-1 font-semibold">{toast.title}</p>
          <p className="mt-1 text-sm leading-6 text-muted">{toast.body}</p>
          <button type="button" className="mt-3 text-sm font-semibold text-primary" onClick={() => setToast(null)}>Dismiss</button>
        </div>
      ) : null}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const value = useContext(NotificationContext);
  if (!value) throw new Error("Notifications need the notification provider.");
  return value;
}
