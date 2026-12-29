"use client";

import {
  Check,
  Clock3,
  Copy,
  Download,
  FileText,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Printer,
  Share2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { VerifiedPartnerBadge } from "@/components/partner/verified-badge";
import { daysUntil, formatDetailDate, type DetailEvent, type DetailStatus, type RequestDetail } from "@/lib/requests/detail";
import type { RequestMessage } from "@/lib/requests/shared";

const tones: Record<DetailStatus, string> = {
  draft: "bg-[#eef2f6] text-[#53657c]",
  submitted: "bg-[#e7f0ff] text-[#1d4ed8]",
  pending_review: "bg-[#e7f0ff] text-[#1d4ed8]",
  in_progress: "bg-[#e7f0ff] text-[#1d4ed8]",
  awaiting_information: "bg-[#fff4e5] text-[#9a5b00]",
  approved: "bg-[#e5f7ef] text-[#0f7a4d]",
  confirmed: "bg-[#e5f7ef] text-[#0f7a4d]",
  completed: "bg-[#e5f7ef] text-[#0f7a4d]",
  cancelled: "bg-[#eef2f6] text-[#53657c]",
  rejected: "bg-[#fdecee] text-[#b42318]",
};

const banners: Record<DetailStatus, string> = {
  draft: "border-[#e6ecf3] bg-white",
  submitted: "border-[#d7e4ff] bg-[#f5f8ff]",
  pending_review: "border-[#d7e4ff] bg-[#f5f8ff]",
  in_progress: "border-[#d7e4ff] bg-[#f5f8ff]",
  awaiting_information: "border-[#ffe3bf] bg-[#fffaf3]",
  approved: "border-[#cfeedd] bg-[#f3fbf7]",
  confirmed: "border-[#cfeedd] bg-[#f3fbf7]",
  completed: "border-[#cfeedd] bg-[#f3fbf7]",
  cancelled: "border-[#e6ecf3] bg-[#f8fafd]",
  rejected: "border-[#f8d0d4] bg-[#fff6f7]",
};

export function RequestDetailView({
  detail,
  messages,
  onComment,
  onChooseInstructor,
}: {
  detail: RequestDetail;
  messages: RequestMessage[];
  onComment: (message: string) => Promise<string>;
  onChooseInstructor?: (instructorId: string) => Promise<string>;
}) {
  const [section, setSection] = useState("overview");
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const countdown = daysUntil(detail.milestoneAt);

  function show(sectionId: string) {
    setSection(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function copyId() {
    await navigator.clipboard.writeText(detail.id);
    setNotice("Request ID copied.");
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: detail.title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setNotice("Link copied.");
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.trim()) return;
    setPending(true);
    setError("");
    const message = await onComment(draft.trim());
    setPending(false);
    if (message) {
      setError(message);
      return;
    }
    setDraft("");
    setNotice("Comment sent.");
  }

  const notes = messages.length > 0 ? messages : [];

  return (
    <div className="grid gap-6 pb-24 lg:pb-0">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href="/dashboard/bookings" className="text-xs font-semibold text-[#2463eb]">My requests</Link>
          <h1 className="mt-2 text-[28px] font-bold tracking-[-0.03em]">{detail.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#eef3fb] px-3 py-1 text-[11px] font-semibold text-[#334e68]">{detail.typeLabel}</span>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${tones[detail.status]}`}>{detail.statusLabel}</span>
          </div>
          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#6d7f96]">
            <div className="flex items-center gap-1"><dt>Request ID</dt><dd className="font-semibold text-[#102443]">#{detail.displayId}</dd><button type="button" onClick={() => void copyId()} className="text-[#2463eb]" aria-label="Copy request ID"><Copy className="h-3.5 w-3.5" /></button></div>
            <div><dt className="inline">Created </dt><dd className="inline font-medium text-[#102443]">{formatDetailDate(detail.createdAt) || "Not recorded"}</dd></div>
            <div><dt className="inline">Updated </dt><dd className="inline font-medium text-[#102443]">{formatDetailDate(detail.updatedAt, true) || "Not recorded"}</dd></div>
          </dl>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => void share()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e6ecf3] bg-white px-3 text-xs font-semibold"><Share2 className="h-3.5 w-3.5" />Share</button>
          <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e6ecf3] bg-white px-3 text-xs font-semibold"><Download className="h-3.5 w-3.5" />Download PDF</button>
          <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e6ecf3] bg-white px-3 text-xs font-semibold"><Printer className="h-3.5 w-3.5" />Print</button>
          <div className="relative">
            <button type="button" aria-expanded={menu} onClick={() => setMenu((value) => !value)} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e6ecf3] bg-white px-3 text-xs font-semibold"><MoreHorizontal className="h-3.5 w-3.5" />More</button>
            {menu ? (
              <div className="absolute right-0 z-10 mt-2 w-48 rounded-2xl border border-[#e6ecf3] bg-white p-2 shadow-[0_12px_40px_rgba(16,36,67,0.08)]">
                <button type="button" className="block w-full rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[#f7f9fc]" onClick={() => { setMenu(false); void copyId(); }}>Copy request ID</button>
                <Link href={detail.editHref} className="block rounded-xl px-3 py-2 text-xs font-semibold hover:bg-[#f7f9fc]" onClick={() => setMenu(false)}>Open the request form</Link>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {notice ? <p className="rounded-2xl bg-[#e7f0ff] px-4 py-3 text-sm text-[#1d4ed8]">{notice}</p> : null}

      <section className={`rounded-[20px] border px-5 py-5 ${banners[detail.status]}`} aria-label="Current status">
        <div className="flex items-start gap-3">
          <StatusMark status={detail.status} />
          <div>
            <p className="text-lg font-bold">{detail.bannerTitle}</p>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-[#334e68]">{detail.bannerBody}</p>
            <p className="mt-3 text-xs font-semibold text-[#2463eb]">Next: {detail.nextStep}</p>
          </div>
        </div>
        {detail.kind === "job" || detail.kind === "cv" ? null : (
          <>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/80">
              <div className="h-full rounded-full bg-[#2463eb]" style={{ width: `${detail.progress}%` }} />
            </div>
            <p className="mt-2 text-[11px] font-semibold text-[#6d7f96]">{detail.progress}% through this request</p>
          </>
        )}
      </section>

      <nav className="sticky top-[76px] z-10 -mx-1 flex gap-2 overflow-x-auto bg-[#f8fafd]/95 px-1 py-2 print:hidden" aria-label="Request sections">
        {(detail.kind === "job" || detail.kind === "cv" ? [["overview", "Overview"], ["places", "Where you can apply"]] : [
          ["overview", "Overview"],
          ["timeline", "Timeline"],
          ["attachments", "Attachments"],
          ["activity", "Activity"],
        ]).map(([id, label]) => (
          <button key={id} type="button" onClick={() => show(id)} className={`h-9 shrink-0 rounded-full px-4 text-xs font-semibold ${section === id ? "bg-[#102443] text-white" : "bg-white text-[#53657c]"}`}>{label}</button>
        ))}
      </nav>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid gap-6">
          <section id="overview" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
            <h2 className="text-lg font-bold">Details</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {detail.fields.map((item) => (
                <div key={item.label} className="rounded-2xl bg-[#f8fafd] px-4 py-3">
                  <dt className="text-[11px] font-semibold tracking-wide text-[#8aa0b8]">{item.label}</dt>
                  <dd className={`mt-1 text-sm ${item.value ? "font-medium text-[#102443]" : "text-[#8aa0b8]"}`}>{item.value || "Not provided yet"}</dd>
                </div>
              ))}
            </dl>
          </section>

          {detail.kind === "driving" ? (
            <section id="instructors" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
              <h2 className="text-lg font-bold">Instructors</h2>
              {!detail.instructors?.length ? <p className="mt-4 text-sm leading-6 text-[#6d7f96]">Instructor details appear here after the team assigns them.</p> : (
                <ul className="mt-4 grid gap-3">
                  {detail.instructors.map((item) => {
                    const chosen = detail.chosenInstructorId === item.id;
                    return (
                      <li key={item.id} className={`rounded-2xl border p-4 ${chosen ? "border-[#2463eb] bg-[#f5f8ff]" : "border-[#e6ecf3]"}`}>
                        <p className="text-base font-bold text-[#102443]">{item.name}{chosen ? " · Chosen" : ""}</p>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#334e68]">{[
                          item.school ? `Driving school: ${item.school}` : "",
                          item.location ? `Location: ${item.location}` : "",
                          `Lessons: ${item.transmission}`,
                          item.pricePerHour ? `Price per hour: £${item.pricePerHour.replace(/^£/, "")}` : "",
                          item.discount ? `Block booking discount: ${item.discount}` : "",
                          item.phone ? `Phone: ${item.phone}` : "",
                          item.whatsapp ? `WhatsApp: ${item.whatsapp}` : "",
                          item.availability ? `Availability: ${item.availability}` : "",
                          item.experience ? `Experience: ${item.experience}` : "",
                          item.rating ? `Rating: ${item.rating}` : "",
                        ].filter(Boolean).join("\n")}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.phone ? <a href={`tel:${item.phone}`} className="inline-flex h-10 items-center rounded-xl bg-[#f4f7fb] px-4 text-xs font-semibold">Call</a> : null}
                          {item.whatsapp ? <a href={`https://wa.me/${item.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-xl bg-[#f4f7fb] px-4 text-xs font-semibold">WhatsApp</a> : null}
                          {onChooseInstructor && !detail.chosenInstructorId && detail.status !== "completed" ? (
                            <button type="button" className="inline-flex h-10 items-center rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white" onClick={() => void onChooseInstructor(item.id).then((message) => { if (message) setError(message); })}>Choose this instructor</button>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {error && detail.kind === "driving" ? <p className="mt-3 text-sm text-[#b42318]">{error}</p> : null}
            </section>
          ) : null}

          {detail.kind === "job" || detail.kind === "cv" ? (
            <section id="places" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
              <h2 className="text-lg font-bold">Where you can apply</h2>
              {detail.related.length === 1 && !detail.related[0]?.href && detail.statusLabel !== "Details sent" ? <p className="mt-4 text-sm leading-6 text-[#6d7f96]">{detail.related[0]?.body}</p> : (
                <ul className="mt-4 grid gap-3">
                  {detail.related.map((item, index) => (
                    <li key={`${item.title}-${index}`} className="rounded-2xl border border-[#e6ecf3] p-4">
                      <p className="text-base font-bold text-[#102443]">{item.title}</p>
                      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#334e68]">{item.body}</p>
                      {item.href ? <a href={item.href} target="_blank" rel="noreferrer" className="mt-3 inline-flex h-10 items-center rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white">Apply here</a> : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}

          {detail.kind === "job" || detail.kind === "cv" ? null : <section id="timeline" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
            <h2 className="text-lg font-bold">Progress</h2>
            <ol className="mt-5 grid gap-0">
              {detail.timeline.map((event, index) => (
                <TimelineRow key={event.title} event={event} last={index === detail.timeline.length - 1} />
              ))}
            </ol>
          </section>}

          {detail.kind === "job" || detail.kind === "cv" ? null : <section id="attachments" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
            <h2 className="text-lg font-bold">Attachments</h2>
            {detail.attachments.length === 0 ? <p className="mt-4 text-sm text-[#6d7f96]">No attachments uploaded.</p> : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {detail.attachments.map((file) => (
                  <li key={file.name} className="flex items-center gap-3 rounded-2xl border border-[#e6ecf3] p-3">
                    <FileText className="h-5 w-5 text-[#2463eb]" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{file.name}</span><span className="block text-[11px] text-[#6d7f96]">{formatDetailDate(file.uploadedAt)} · {file.size}</span></span>
                    <a href={file.href} className="text-xs font-semibold text-[#2463eb]">Download</a>
                  </li>
                ))}
              </ul>
            )}
          </section>}

          {detail.kind === "job" || detail.kind === "cv" ? null : <section id="notes" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
            <h2 className="text-lg font-bold">Notes</h2>
            {notes.length === 0 ? <p className="mt-4 text-sm text-[#6d7f96]">No comments yet.</p> : (
              <ol className="mt-4 grid gap-4">
                {notes.map((note) => (
                  <li key={note.id || note.createdAt} className="flex gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e7f0ff] text-xs font-bold text-[#2463eb]">{initials(note.name)}</span>
                    <div>
                      <p className="text-sm font-semibold">{note.name} <span className="font-medium text-[#8aa0b8]">{formatDetailDate(note.createdAt, true)}</span></p>
                      <p className="mt-1 text-sm leading-6 text-[#334e68]">{note.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {detail.notesOpen ? (
              <form onSubmit={(event) => void send(event)} className="mt-5 grid gap-3">
                <label htmlFor="request-comment" className="text-xs font-semibold text-[#53657c]">Add a comment</label>
                <textarea id="request-comment" value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-24 rounded-2xl border border-[#e6ecf3] bg-[#f8fafd] px-4 py-3 text-sm outline-none focus:border-[#2463eb]" placeholder="Write an update for the SettlingIN desk" />
                {error ? <p className="text-sm text-[#b42318]">{error}</p> : null}
                <button type="submit" disabled={pending || draft.trim().length === 0} className="h-10 w-fit rounded-xl bg-[#2463eb] px-4 text-xs font-semibold text-white disabled:opacity-50">{pending ? "Sending…" : "Send comment"}</button>
              </form>
            ) : <p className="mt-4 text-sm text-[#6d7f96]">Comments are closed on this request.</p>}
          </section>}

          {detail.kind === "job" || detail.kind === "cv" ? null : <details id="activity" className="scroll-mt-28 rounded-[20px] border border-[#e6ecf3] bg-white p-5 shadow-[0_10px_30px_rgba(16,36,67,0.04)]">
            <summary className="cursor-pointer text-lg font-bold">Activity</summary>
            {detail.activity.length === 0 ? <p className="mt-4 text-sm text-[#6d7f96]">No activity yet.</p> : (
              <ol className="mt-4 grid gap-3">
                {detail.activity.map((item) => (
                  <li key={`${item.title}-${item.at}`} className="grid gap-1 border-t border-[#eef2f7] py-3 first:border-0">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-[#6d7f96]">{formatDetailDate(item.at, true) || "Time not recorded"}</p>
                    <p className="text-sm leading-6 text-[#334e68]">{item.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </details>}
        </div>

        <aside className="grid gap-4 xl:sticky xl:top-28 print:hidden">
          {detail.milestoneLabel && countdown !== null ? (
            <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
              <p className="text-[11px] font-semibold tracking-wide text-[#8aa0b8]">{detail.milestoneLabel.toUpperCase()}</p>
              <p className="mt-2 text-2xl font-bold">{countdown > 0 ? `${countdown} days` : countdown === 0 ? "Today" : "Date passed"}</p>
              <p className="mt-1 text-xs text-[#6d7f96]">{formatDetailDate(detail.milestoneAt)}</p>
            </section>
          ) : null}
          {detail.kind === "job" || detail.kind === "cv" ? null : <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
            <h2 className="text-sm font-bold">Assigned</h2>
            {detail.contact ? (
              <div className="mt-4">
                {detail.contact.photoUrl ? <img src={detail.contact.photoUrl} alt="" className="h-12 w-12 rounded-full object-cover" /> : <span className="grid h-12 w-12 place-items-center rounded-full bg-[#e7f0ff] text-sm font-bold text-[#2463eb]">{initials(detail.contact.name)}</span>}
                <p className="mt-3 font-semibold">{detail.contact.name}</p>
                {detail.contact.verified ? <p className="mt-2"><VerifiedPartnerBadge /></p> : null}
                <p className="text-xs text-[#6d7f96]">{detail.contact.role}</p>
                {detail.contact.rating ? <p className="mt-2 text-sm">Rating {detail.contact.rating.toFixed(1)}</p> : null}
                {detail.contact.make || detail.contact.model || detail.contact.colour || detail.contact.plate ? <p className="mt-2 text-sm">{[detail.contact.make, detail.contact.model, detail.contact.colour, detail.contact.plate].filter(Boolean).join(" · ")}</p> : null}
                {detail.contact.carPhotoUrl ? <img src={detail.contact.carPhotoUrl} alt="" className="mt-3 h-16 w-24 rounded-xl object-cover" /> : null}
                <p className="mt-3 text-sm">{detail.contact.email || "Email not provided yet"}</p>
                <p className="text-sm">{detail.contact.phone || "Phone not provided yet"}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => show("notes")} className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#e7f0ff] px-3 text-xs font-semibold text-[#2463eb]"><MessageSquare className="h-3.5 w-3.5" />Message</button>
                  {detail.contact.email ? <a href={`mailto:${detail.contact.email}`} className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#f4f7fb] px-3 text-xs font-semibold"><Mail className="h-3.5 w-3.5" />Email</a> : null}
                  {detail.contact.phone ? <a href={`tel:${detail.contact.phone}`} className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#f4f7fb] px-3 text-xs font-semibold"><Phone className="h-3.5 w-3.5" />Call</a> : null}
                </div>
              </div>
            ) : <p className="mt-3 text-sm text-[#6d7f96]">No staff assigned.</p>}
          </section>}
          <section className="rounded-[20px] border border-[#e6ecf3] bg-white p-5">
            <h2 className="text-sm font-bold">{detail.relatedTitle}</h2>
            <ul className="mt-3 grid gap-3">
              {detail.related.map((item, index) => (
                <li key={`${item.title}-${index}`}>
                  <p className="text-xs font-semibold text-[#8aa0b8]">{item.title}</p>
                  {detail.kind === "job" || detail.kind === "cv" ? (
                    <>
                      <p className="mt-1 whitespace-pre-line text-sm text-[#334e68]">{item.body}</p>
                      {item.href ? <a href={item.href} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-sm font-semibold text-[#2463eb]">Apply here</a> : null}
                    </>
                  ) : item.href ? <a href={item.href} className="mt-1 inline-flex items-start gap-1 text-sm font-medium text-[#2463eb]"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{item.body}</a> : <p className="mt-1 text-sm text-[#334e68]">{item.body}</p>}
                </li>
              ))}
            </ul>
          </section>
          <section className="hidden rounded-[20px] border border-[#e6ecf3] bg-white p-5 xl:block">
            <h2 className="text-sm font-bold">Actions</h2>
            <ActionList detail={detail} onComment={() => show("notes")} onCancel={() => { setDraft("I would like to cancel this request."); show("notes"); }} />
          </section>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#e6ecf3] bg-white px-4 py-3 xl:hidden print:hidden">
        <ActionList detail={detail} compact onComment={() => show("notes")} onCancel={() => { setDraft("I would like to cancel this request."); show("notes"); }} />
      </div>
    </div>
  );
}

function ActionList({ detail, compact, onComment, onCancel }: { detail: RequestDetail; compact?: boolean; onComment: () => void; onCancel: () => void }) {
  return (
    <div className={compact ? "flex gap-2 overflow-x-auto" : "mt-3 grid gap-2"}>
      {detail.actions.map((action) => {
        const className = action.intent === "primary"
          ? "bg-[#2463eb] text-white"
          : action.intent === "danger"
            ? "bg-[#fdecee] text-[#b42318]"
            : "bg-[#f4f7fb] text-[#102443]";
        const shared = `inline-flex h-10 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold ${className}`;
        if (action.href) return <Link key={action.id} href={action.href} className={shared}>{action.label}</Link>;
        return (
          <button
            key={action.id}
            type="button"
            className={shared}
            onClick={() => {
              if (action.intent === "print") window.print();
              else if (action.intent === "share") void navigator.clipboard.writeText(window.location.href);
              else if (action.intent === "copy") void navigator.clipboard.writeText(detail.id);
              else if (action.id === "pay-removals") {
                void fetch("/api/removals/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: detail.id }) })
                  .then(async (response) => {
                    const body = (await response.json().catch(() => null)) as { url?: string; message?: string } | null;
                    if (body?.url) window.location.href = body.url;
                    else window.alert(body?.message || "Payment could not be started.");
                  });
              }
              else if (action.id === "cancel") onCancel();
              else onComment();
            }}
          >
            {action.label}
          </button>
        );
      })}
    </div>
  );
}

function TimelineRow({ event, last }: { event: DetailEvent; last: boolean }) {
  const done = event.state === "done";
  const current = event.state === "current";
  return (
    <li className="grid grid-cols-[28px_1fr] gap-3">
      <div className="flex flex-col items-center">
        <span className={`grid h-7 w-7 place-items-center rounded-full ${done ? "bg-[#12b76a] text-white" : current ? "bg-[#2463eb] text-white" : "bg-[#eef2f6] text-[#8aa0b8]"}`}>
          {done ? <Check className="h-3.5 w-3.5" /> : current ? <Clock3 className="h-3.5 w-3.5" /> : <span className="h-2 w-2 rounded-full bg-current" />}
        </span>
        {last ? null : <span className={`my-1 w-px flex-1 ${done ? "bg-[#b7ebcf]" : "bg-[#e6ecf3]"}`} />}
      </div>
      <div className="pb-5">
        <p className="text-sm font-semibold">{event.title}</p>
        <p className="mt-1 text-xs text-[#6d7f96]">{[formatDetailDate(event.at, true), event.actor].filter(Boolean).join(" · ") || "Waiting"}</p>
        <p className="mt-1 text-sm text-[#334e68]">{event.body}</p>
      </div>
    </li>
  );
}

function StatusMark({ status }: { status: DetailStatus }) {
  const negative = status === "rejected" || status === "cancelled";
  return (
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${negative ? "bg-[#fdecee] text-[#b42318]" : status === "approved" || status === "confirmed" || status === "completed" ? "bg-[#e5f7ef] text-[#0f7a4d]" : "bg-[#e7f0ff] text-[#2463eb]"}`}>
      {negative ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
    </span>
  );
}

function initials(name: string) {
  const letters = name.split(" ").map((part) => part.charAt(0)).join("").slice(0, 2).toUpperCase();
  return letters || "S";
}

export function RequestDetailSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden="true">
      <div className="h-28 animate-pulse rounded-[20px] bg-white" />
      <div className="h-32 animate-pulse rounded-[20px] bg-white" />
      <div className="h-64 animate-pulse rounded-[20px] bg-white" />
    </div>
  );
}
