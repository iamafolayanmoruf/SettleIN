"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useNotifications } from "./provider";
import { cn } from "@/lib/utils";

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function NotificationBell({ tone = "site" }: { tone?: "site" | "dashboard" }) {
  const { signedIn, notifications, unread, ring, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ringing, setRinging] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const active = notifications.find((item) => item.id === activeId) ?? null;

  useEffect(() => {
    if (!ring) return;
    setRinging(true);
    const timer = window.setTimeout(() => setRinging(false), 1400);
    return () => window.clearTimeout(timer);
  }, [ring]);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveId(null);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setActiveId(null);
      }
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!signedIn) return null;

  async function openItem(id: string) {
    setActiveId(id);
    await markRead(id);
  }

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={unread ? `${unread} unread notifications` : "Notifications"}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          setActiveId(null);
        }}
        className={cn(
          "relative grid place-items-center border bg-surface",
          tone === "dashboard" ? "h-10 w-10 rounded-[10px] border-[#e6ecf3]" : "h-11 w-11 rounded-full border-border",
          ringing ? "notice-bell-ring" : "",
        )}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#e11d48] px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-3xl border border-border bg-surface p-4 shadow-[0_24px_60px_-36px_rgba(16,35,58,0.45)]">
          {active ? (
            <div>
              <button type="button" className="text-sm font-semibold text-primary" onClick={() => setActiveId(null)}>Back to notifications</button>
              <p className="mt-3 text-xs font-semibold tracking-wide text-primary uppercase">{active.category}</p>
              <h2 className="mt-1 text-lg font-semibold">{active.title}</h2>
              <p className="mt-1 text-xs text-muted">{when(active.createdAt)} · Read</p>
              <p className="mt-3 text-sm leading-6">{active.body}</p>
              {active.href ? <Link href={active.href} className="mt-4 inline-flex text-sm font-semibold text-primary" onClick={() => setOpen(false)}>Open related page</Link> : null}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">Notifications</p>
                <Link href="/dashboard/notifications" className="text-sm font-semibold text-primary" onClick={() => setOpen(false)}>View all</Link>
              </div>
              {notifications.length === 0 ? (
                <p className="mt-4 text-sm leading-6 text-muted">You have no notifications yet.</p>
              ) : (
                <ul className="mt-3 grid max-h-96 gap-2 overflow-auto">
                  {notifications.slice(0, 8).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void openItem(item.id)}
                        className={cn("w-full rounded-2xl px-3 py-3 text-left", item.read ? "bg-transparent" : "bg-[#eef4ff]")}
                      >
                        <span className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-primary uppercase">
                          <span>{item.category}</span>
                          <span>{item.read ? "Read" : "Unread"}</span>
                        </span>
                        <span className={cn("mt-1 block text-sm", item.read ? "font-medium" : "font-semibold")}>{item.title}</span>
                        <span className="mt-1 block text-sm leading-5 text-muted">{item.preview}</span>
                        <span className="mt-1 block text-[11px] text-muted">{when(item.createdAt)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
