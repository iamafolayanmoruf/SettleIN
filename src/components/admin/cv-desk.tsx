"use client";

import { useEffect, useMemo, useState } from "react";
import { cvPaymentLabel, cvRequestStatuses, cvStatusLabel } from "@/lib/cv/catalog";
import type { CvRequest } from "@/lib/cv/store";

type Staff = { email: string; full_name: string };

export function CvDesk() {
  const [requests, setRequests] = useState<CvRequest[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [review, setReview] = useState("");
  const [interviewSuggestions, setInterviewSuggestions] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  async function load() {
    const response = await fetch("/api/admin/cv");
    const body = (await response.json()) as { requests?: CvRequest[]; staff?: Staff[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests(body.requests ?? []);
    setStaff(body.staff ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.fullName} ${item.email} ${item.reference} ${item.jobTitle}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!status || item.status === status);
  }), [requests, query, status]);

  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;
  const paid = requests.filter((item) => item.paymentStatus === "paid");
  const pending = requests.filter((item) => !["completed", "cancelled"].includes(item.status));
  const completed = requests.filter((item) => item.status === "completed" || item.status === "ready_for_download");
  const now = Date.now();
  const day = paid.filter((item) => now - new Date(item.createdAt).getTime() < 86400000).length;
  const week = paid.filter((item) => now - new Date(item.createdAt).getTime() < 7 * 86400000).length;
  const month = paid.filter((item) => now - new Date(item.createdAt).getTime() < 30 * 86400000).length;
  const turnaround = completed
    .filter((item) => item.paidAt)
    .map((item) => (new Date(item.updatedAt).getTime() - new Date(item.paidAt as string).getTime()) / 3600000);
  const averageHours = turnaround.length ? Math.round(turnaround.reduce((sum, item) => sum + item, 0) / turnaround.length) : 0;

  useEffect(() => {
    if (!current) return;
    setReview(current.review);
    setInterviewSuggestions(current.interviewSuggestions);
    setRecommendations(current.recommendations);
    setInternalNotes(current.internalNotes);
    setAssignedTo(current.assignedTo);
    setReply("");
  }, [current]);

  async function act(payload: Record<string, unknown>) {
    if (!current) return;
    setMessage("");
    const response = await fetch("/api/admin/cv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, ...payload }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That update could not be saved."));
    if (response.ok) await load();
  }

  async function upload(file: File | null) {
    if (!current || !file) return;
    const form = new FormData();
    form.set("id", current.id);
    form.set("file", file);
    const response = await fetch("/api/admin/cv", { method: "POST", body: form });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Uploaded." : "The file could not be uploaded."));
    if (response.ok) await load();
  }

  function exportReport() {
    const rows = [["Reference", "Name", "Email", "Job title", "Status", "Payment", "Assigned", "Created"]];
    for (const item of requests) rows.push([item.reference, item.fullName, item.email, item.jobTitle, item.status, item.paymentStatus, item.assignedName, item.createdAt]);
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uk-cv-requests.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">UK CV Assistant Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Only paid requests appear here. Review the CV, upload the finished files, and send them to the member.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-4">
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm"><span className="block text-2xl font-semibold">{pending.length}</span>Pending</p>
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm"><span className="block text-2xl font-semibold">{completed.length}</span>Completed</p>
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm"><span className="block text-2xl font-semibold">{averageHours}h</span>Average turnaround</p>
        <p className="rounded-2xl border border-border bg-surface p-4 text-sm"><span className="block text-2xl font-semibold">{day}/{week}/{month}</span>Day / week / month</p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, request ID, or job title" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All statuses</option>
          {cvRequestStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <button type="button" onClick={exportReport} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold">Export request reports</button>
      </div>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <ul className="grid gap-2">
          {visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left text-sm ${current?.id === item.id ? "border-primary" : "border-border"}`}>
                <span className="block font-semibold">{item.jobTitle}</span>
                <span className="text-muted">{item.reference} · {cvStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5">
            <h2 className="text-xl font-semibold">{current.fullName}</h2>
            <p className="text-sm text-muted">{current.email} · {current.reference} · Payment {cvPaymentLabel(current.paymentStatus)}</p>
            <p className="text-sm">Job title: {current.jobTitle}</p>
            {current.industry ? <p className="text-sm">Industry: {current.industry}</p> : null}
            {current.jobDescription ? <p className="text-sm leading-6">{current.jobDescription}</p> : null}
            {current.option === "new_cv" ? <pre className="overflow-auto rounded-xl bg-background p-3 text-xs">{JSON.stringify(current.questionnaire, null, 2)}</pre> : null}
            <div className="flex flex-wrap gap-3">
              {current.files.map((file) => (
                <a key={file.id} href={`/api/cv/files/${file.id}?admin=1`} className="text-sm font-semibold text-primary">{file.kind === "source" ? "Download uploaded CV" : `Download ${file.fileName}`}</a>
              ))}
            </div>
            <label className="grid gap-1 text-sm font-semibold">Assign to team member
              <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                <option value="">Unassigned</option>
                {staff.map((item) => <option key={item.email} value={item.email}>{item.full_name || item.email}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Status
              <select value={current.status} onChange={(event) => void act({ action: "status", status: event.target.value })} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                {cvRequestStatuses.filter((item) => item.value !== "payment_pending").map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-semibold">Personalised review
              <textarea value={review} onChange={(event) => setReview(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Interview preparation
              <textarea value={interviewSuggestions} onChange={(event) => setInterviewSuggestions(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Recommendations
              <textarea value={recommendations} onChange={(event) => setRecommendations(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 text-sm font-semibold">Internal notes
              <textarea value={internalNotes} onChange={(event) => setInternalNotes(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "save", assignedTo, assignedName: staff.find((item) => item.email === assignedTo)?.full_name || assignedTo, review, interviewSuggestions, recommendations, internalNotes })}>Save notes</button>
            <label className="grid gap-1 text-sm font-semibold">Upload completed CV
              <input type="file" accept=".pdf,.docx,.rtf" onChange={(event) => void upload(event.target.files?.[0] ?? null)} />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "send" })}>Send to User</button>
            <label className="grid gap-1 text-sm font-semibold">Reply to user
              <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left text-sm font-semibold text-primary" onClick={() => void act({ action: "reply", reply })}>Send reply</button>
          </section>
        ) : <p className="text-sm text-muted">No paid CV requests yet.</p>}
      </div>
    </div>
  );
}
