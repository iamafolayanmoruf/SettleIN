"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type Row = { userId: string; name: string; category: string; status: string; submittedAt: string; reviewNote: string };

export function statusWord(status: string) {
  if (status === "approved") return "Approved";
  if (status === "pending" || status === "submitted") return "Waiting for review";
  if (status === "rejected") return "Declined";
  if (status === "more_info") return "More documents needed";
  if (status === "suspended") return "Suspended";
  if (status === "expired") return "More documents needed";
  return "Draft";
}

function when(value: string) {
  if (!value) return "Not submitted";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16).replace("T", " ");
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function VerificationDesk() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("waiting");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void fetch("/api/admin/verification")
      .then(async (response) => {
        const body = (await response.json()) as { applications?: Row[]; message?: string };
        if (!response.ok) {
          setMessage(body.message || "Applications could not be loaded.");
          return;
        }
        setRows(body.applications ?? []);
      })
      .catch(() => setMessage("Applications could not be loaded."));
  }, []);

  const counts = {
    waiting: rows.filter((row) => row.status === "pending" || row.status === "submitted").length,
    more: rows.filter((row) => row.status === "more_info" || row.status === "expired").length,
    approved: rows.filter((row) => row.status === "approved").length,
    declined: rows.filter((row) => row.status === "rejected").length,
  };
  const visible = useMemo(() => rows.filter((row) => {
    if (filter === "waiting") return row.status === "pending" || row.status === "submitted";
    if (filter === "more") return row.status === "more_info" || row.status === "expired";
    if (filter === "approved") return row.status === "approved";
    if (filter === "declined") return row.status === "rejected";
    return true;
  }), [rows, filter]);

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[10px] font-bold tracking-[0.14em] text-muted">SUPPORT TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Partner Applications</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">When a partner sends every required document, their name appears here. Open the name to see the documents, then approve, ask for another document, or decline with a reason.</p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["waiting", "Waiting for review", counts.waiting],
          ["more", "More documents", counts.more],
          ["approved", "Approved", counts.approved],
          ["declined", "Declined", counts.declined],
        ].map(([key, label, value]) => (
          <li key={key}>
            <button type="button" onClick={() => setFilter(String(key))} className={`w-full rounded-2xl border p-4 text-left ${filter === key ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
              <span className="block text-2xl font-semibold">{value}</span>
              <span className="mt-1 block text-xs text-muted">{label}</span>
            </button>
          </li>
        ))}
      </ul>
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      {visible.length === 0 ? (
        <div className="rounded-[1.5rem] border border-dashed border-border bg-surface px-6 py-12 text-center">
          <p className="text-lg font-semibold">No applications in this list</p>
          <p className="mt-2 text-sm text-muted">A partner appears here by name after they submit their documents.</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.map((row) => (
            <li key={row.userId}>
              <Link href={`/admin/verification/${row.userId}`} className="flex flex-wrap items-center justify-between gap-3 rounded-[1.5rem] border border-border bg-surface px-5 py-4">
                <span>
                  <span className="block text-lg font-semibold">{row.name}</span>
                  <span className="mt-1 block text-sm text-muted">{row.category || "Partner"} · {when(row.submittedAt)}</span>
                </span>
                <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold">{statusWord(row.status)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
