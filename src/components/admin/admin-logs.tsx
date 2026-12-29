"use client";

import { useEffect, useState } from "react";
import { adminWhen } from "@/lib/admin/format";
import { Empty, Panel } from "./ui";

type LogRow = {
  id: string;
  at: string;
  admin: string;
  role: string;
  action: string;
  target: string;
  ip: string;
  device: string;
  status: string;
};

export function AdminLogs() {
  const [logs, setLogs] = useState<LogRow[] | null>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    void fetch("/api/admin/logs").then(async (response) => {
      const body = (await response.json().catch(() => null)) as { logs?: LogRow[]; message?: string } | null;
      if (!response.ok) {
        setMessage(body?.message || "Admin logs could not be loaded.");
        setLogs([]);
        return;
      }
      setLogs(body?.logs ?? []);
    }).catch(() => {
      setMessage("Admin logs could not be loaded.");
      setLogs([]);
    });
  }, []);

  const visible = (logs ?? []).filter((item) => {
    const haystack = `${item.admin} ${item.role} ${item.action} ${item.target} ${item.ip} ${item.device}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });

  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Admin Logs</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted">Every administrative action is recorded here. These records are read-only.</p>
      </header>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search administrator, role, action, IP, or device" className="min-h-11 rounded-2xl border border-border bg-surface px-4 text-sm" />
      {message ? <p className="text-sm font-semibold">{message}</p> : null}
      <Panel title="Recorded actions">
        {logs == null ? <Empty>Loading admin logs.</Empty> : visible.length === 0 ? <Empty>No admin actions have been recorded yet.</Empty> : (
          <ul className="grid gap-3">
            {visible.map((entry) => (
              <li key={entry.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="break-words text-sm font-semibold">{entry.action}</p>
                  <p className="text-xs text-muted">{adminWhen(entry.at)}</p>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-muted">Administrator</dt><dd className="break-words font-medium">{entry.admin || "Unknown"}</dd></div>
                  <div><dt className="text-muted">Role</dt><dd className="break-words font-medium">{entry.role || "Not recorded"}</dd></div>
                  <div><dt className="text-muted">Target</dt><dd className="break-words font-medium">{entry.target || "—"}</dd></div>
                  <div><dt className="text-muted">IP address</dt><dd className="break-words font-medium">{entry.ip || "Not available"}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-muted">Device</dt><dd className="break-words font-medium">{entry.device || "Not available"}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
