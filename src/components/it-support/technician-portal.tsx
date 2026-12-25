"use client";

import { useEffect, useState } from "react";
import { itSupportStatusLabel } from "@/lib/it-support/catalog";
import type { ItSupportRequest } from "@/lib/it-support/store";

export function ItSupportTechnicianPortal() {
  const [jobs, setJobs] = useState<ItSupportRequest[]>([]);
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [sessionLink, setSessionLink] = useState("");
  const [appointmentAt, setAppointmentAt] = useState("");
  const [workNotes, setWorkNotes] = useState("");
  const [actionsTaken, setActionsTaken] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/it-support/technician");
    const body = (await response.json()) as { jobs?: ItSupportRequest[]; message?: string };
    if (!response.ok) {
      setError(body.message || "Assigned jobs could not be loaded.");
      return;
    }
    setJobs(body.jobs ?? []);
  }

  useEffect(() => { void load(); }, []);
  const current = jobs.find((item) => item.id === selected) ?? jobs[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setSessionLink(current.sessionLink);
    setAppointmentAt(current.appointmentAt ? current.appointmentAt.slice(0, 16) : "");
    setWorkNotes(current.workNotes);
    setActionsTaken(current.actionsTaken);
    setReply("");
    setRecommendation("");
  }, [current]);

  async function act(payload: Record<string, unknown>) {
    if (!current) return;
    const response = await fetch("/api/it-support/technician", {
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
    const started = await fetch("/api/it-support/technician", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "upload-url", id: current.id, fileName: file.name, fileSize: file.size }),
    });
    const startBody = (await started.json().catch(() => null)) as { signedUrl?: string; path?: string; message?: string } | null;
    if (!started.ok || !startBody?.signedUrl || !startBody.path) {
      setMessage(startBody?.message || "The file could not be uploaded.");
      return;
    }
    const put = await fetch(startBody.signedUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
    if (!put.ok) {
      setMessage("The file upload did not finish.");
      return;
    }
    await act({ action: "record-file", path: startBody.path, fileName: file.name, fileSize: file.size });
  }

  if (error) return <p className="px-5 py-12 text-sm">{error}</p>;

  return (
    <div className="mx-auto grid max-w-5xl gap-5 px-5 py-12 md:px-8">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">Technician Portal</h1>
      <p className="text-sm leading-6 text-muted">You can see only the Remote IT Support jobs assigned to you.</p>
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <ul className="grid gap-2">
          {jobs.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left text-sm ${current?.id === item.id ? "border-primary" : "border-border"}`}>
                <span className="block font-semibold">{item.reference}</span>
                <span className="text-muted">{item.deviceType} · {itSupportStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 text-sm">
            <h2 className="text-xl font-semibold">{current.fullName}</h2>
            <p>{current.deviceType} · {current.deviceBrand} {current.deviceModel}</p>
            <p className="leading-6">{current.description}</p>
            <div className="flex flex-wrap gap-3">
              {current.files.map((file) => <a key={file.id} href={`/api/it-support/files/${file.id}`} className="font-semibold text-primary">{file.fileName}</a>)}
            </div>
            <label className="grid gap-1 font-semibold">Appointment
              <input type="datetime-local" value={appointmentAt} onChange={(event) => setAppointmentAt(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Remote support session link
              <input value={sessionLink} onChange={(event) => setSessionLink(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Completed work notes
              <textarea value={workNotes} onChange={(event) => setWorkNotes(event.target.value)} rows={4} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <label className="grid gap-1 font-semibold">Actions taken
              <textarea value={actionsTaken} onChange={(event) => setActionsTaken(event.target.value)} rows={4} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left font-semibold text-primary" onClick={() => void act({ action: "save", appointmentAt, sessionLink, workNotes, actionsTaken })}>Save job update</button>
            <label className="grid gap-1 font-semibold">Upload a software installation guide
              <input type="file" accept=".jpg,.jpeg,.png,.pdf,.docx,.mp4" onChange={(event) => void upload(event.target.files?.[0] ?? null)} />
            </label>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="font-semibold text-primary" onClick={() => void act({ action: "status", status: "support_in_progress" })}>Start support</button>
              <button type="button" className="font-semibold text-primary" onClick={() => void act({ action: "status", status: "awaiting_confirmation" })}>Ask the user to confirm</button>
              <button type="button" className="font-semibold text-primary" onClick={() => void act({ action: "status", status: "completed" })}>Mark completed</button>
            </div>
            <label className="grid gap-1 font-semibold">Message the user
              <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" />
            </label>
            <button type="button" className="text-left font-semibold text-primary" onClick={() => void act({ action: "reply", reply })}>Send message</button>
            {current.messages.map((item) => <p key={item.id}><span className="font-semibold">{item.authorName}:</span> {item.body}</p>)}
            <label className="grid gap-1 font-semibold">Recommend additional work
              <textarea value={recommendation} onChange={(event) => setRecommendation(event.target.value)} rows={3} className="rounded-xl border border-border bg-background px-3 py-2 font-normal" placeholder="Stop after the agreed scope and describe the extra work for the Admin Team." />
            </label>
            <button type="button" className="text-left font-semibold text-primary" onClick={() => void act({ action: "recommend", recommendation })}>Send recommendation</button>
          </section>
        ) : <p className="text-sm text-muted">No jobs are assigned to you.</p>}
      </div>
    </div>
  );
}
