"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { notificationCategories } from "@/lib/notifications/types";
import { useNotifications } from "./provider";
import { cn } from "@/lib/utils";

function when(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function NotificationCenter() {
  const { notifications, unread, markRead, markAllRead, keep, remove, removeRead } = useNotifications();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const text = query.trim().toLowerCase();
    return notifications
      .filter((item) => category === "All" || item.category === category)
      .filter((item) => !text || `${item.title} ${item.body} ${item.category}`.toLowerCase().includes(text))
      .sort((a, b) => {
        const delta = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sort === "newest" ? -delta : delta;
      });
  }, [notifications, query, category, sort]);

  const open = notifications.find((item) => item.id === openId) ?? null;

  async function openItem(id: string) {
    setOpenId(id);
    await markRead(id);
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Notification Center</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Bookings, requests, support replies, and account updates collect here. Unread items stay highlighted until you open them.</p>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="notification-search">Search notifications</label>
        <input id="notification-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search notifications" className="min-h-11 min-w-56 flex-1 rounded-full border border-border bg-surface px-4 text-sm" />
        <select aria-label="Filter by category" value={category} onChange={(event) => setCategory(event.target.value)} className="min-h-11 rounded-full border border-border bg-surface px-3 text-sm">
          <option>All</option>
          {notificationCategories.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select aria-label="Sort notifications" value={sort} onChange={(event) => setSort(event.target.value as "newest" | "oldest")} className="min-h-11 rounded-full border border-border bg-surface px-3 text-sm">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
      <div className="flex flex-wrap gap-3 text-sm font-semibold">
        <button type="button" className="text-primary" onClick={() => void markAllRead()} disabled={unread === 0}>Mark all as read</button>
        <button type="button" className="text-primary" onClick={() => { void remove(selected); setSelected([]); }} disabled={selected.length === 0}>Delete selected</button>
        <button type="button" className="text-primary" onClick={() => void removeRead()}>Delete all read</button>
      </div>
      {open ? (
        <article className="rounded-[1.5rem] border border-border bg-surface p-5">
          <button type="button" className="text-sm font-semibold text-primary" onClick={() => setOpenId(null)}>Back to list</button>
          <p className="mt-3 text-xs font-semibold tracking-wide text-primary uppercase">{open.category} · {open.read ? "Read" : "Unread"}{open.kept ? " · Kept" : ""}</p>
          <h2 className="mt-1 text-2xl font-semibold">{open.title}</h2>
          <p className="mt-1 text-sm text-muted">{when(open.createdAt)}</p>
          <p className="mt-4 text-sm leading-7">{open.body}</p>
          <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
            {open.href ? <Link href={open.href} className="text-primary">Open related page</Link> : null}
            <button type="button" onClick={() => void keep(open.id, !open.kept)}>{open.kept ? "Stop keeping" : "Keep"}</button>
            <button type="button" onClick={() => { void remove([open.id]); setOpenId(null); }}>Delete</button>
          </div>
        </article>
      ) : null}
      {visible.length === 0 ? (
        <div className="rounded-[1.75rem] border border-border bg-surface px-5 py-10 text-center">
          <p className="font-semibold">You are caught up</p>
          <p className="mt-1 text-sm text-muted">New booking, support, and account updates will land here.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.map((item) => (
            <li key={item.id} className={cn("rounded-[1.35rem] border border-border px-4 py-4", item.read ? "bg-surface" : "bg-[#eef4ff]")}>
              <div className="flex items-start gap-3">
                <input type="checkbox" className="mt-1" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.title}`} />
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => void openItem(item.id)}>
                  <span className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wide text-primary uppercase">
                    <span>{item.category}</span>
                    <span>{item.read ? "Read" : "Unread"}</span>
                    {item.kept ? <span>Kept</span> : null}
                  </span>
                  <span className={cn("mt-1 block", item.read ? "font-medium" : "font-semibold")}>{item.title}</span>
                  <span className="mt-1 block text-sm leading-6 text-muted">{item.preview}</span>
                  <span className="mt-1 block text-xs text-muted">{when(item.createdAt)}</span>
                </button>
                {item.read ? null : <button type="button" className="text-sm font-semibold text-primary" onClick={() => void markRead(item.id)}>Mark read</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
