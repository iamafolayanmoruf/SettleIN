"use client";

import { useEffect, useState } from "react";
import { categoryCatalog, fieldValue } from "@/lib/requests/catalog";
import { drivingStatusLabel, parseDrivingInstructors, type DrivingInstructor } from "@/lib/requests/driving-instructors";
import type { ServiceRequest } from "@/lib/requests/shared";

const emptyInstructor: Omit<DrivingInstructor, "id"> = {
  name: "",
  school: "",
  location: "",
  transmission: "Manual",
  pricePerHour: "",
  discount: "",
  phone: "",
  whatsapp: "",
  availability: "",
  experience: "",
  rating: "",
};

function finished(item: ServiceRequest) {
  return item.status === "completed" || item.status === "closed" || item.status === "cancelled";
}

export function DrivingDesk() {
  const category = categoryCatalog.driving;
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [tab, setTab] = useState<"open" | "done">("open");
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState("");
  const [place, setPlace] = useState("");
  const [message, setMessage] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [instructors, setInstructors] = useState<DrivingInstructor[]>([]);
  const [draft, setDraft] = useState(emptyInstructor);
  const [status, setStatus] = useState("submitted");
  const [pending, setPending] = useState(false);

  async function load() {
    const [openResponse, closedResponse] = await Promise.all([
      fetch("/api/admin/requests?kind=driving"),
      fetch("/api/admin/requests?kind=closed"),
    ]);
    const openBody = (await openResponse.json()) as { requests?: ServiceRequest[]; message?: string };
    const closedBody = (await closedResponse.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!openResponse.ok) {
      setMessage(openBody.message || "Driving lesson requests could not be loaded.");
      return;
    }
    const closed = closedResponse.ok ? (closedBody.requests ?? []).filter((item) => item.kind === "driving") : [];
    const open = (openBody.requests ?? []).filter((item) => item.kind === "driving");
    const seen = new Set<string>();
    setRequests([...open, ...closed].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    }));
  }

  useEffect(() => {
    void load();
  }, []);

  const openRequests = requests.filter((item) => !finished(item));
  const doneRequests = requests.filter((item) => finished(item));
  const listed = (tab === "done" ? doneRequests : openRequests).filter((item) => {
    const haystack = `${item.fullName} ${item.email} ${item.summary} ${item.details.city} ${item.details.postcode}`.toLowerCase();
    const location = `${item.details.city} ${item.details.postcode} ${item.summary}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && location.includes(place.trim().toLowerCase());
  });
  const current = requests.find((item) => item.id === selectedId) ?? null;

  function open(item: ServiceRequest) {
    setSelectedId(item.id);
    setInstructors(parseDrivingInstructors(item.details.instructors));
    setDraft({ ...emptyInstructor, location: [item.details.city, item.details.postcode].filter(Boolean).join(", "), transmission: item.details.transmission === "Automatic" ? "Automatic" : "Manual" });
    setStatus(item.status === "driver_assigned" ? "in_progress" : item.status === "matches_found" ? "instructor_assigned" : item.status || "submitted");
    setMessage("");
    setFormMessage("");
  }

  function addInstructor() {
    if (draft.name.trim().length < 2) {
      setFormMessage("Write the instructor name.");
      return;
    }
    if (draft.location.trim().length < 2) {
      setFormMessage("Write the instructor location.");
      return;
    }
    if (draft.pricePerHour.trim().length < 1) {
      setFormMessage("Write the price per hour.");
      return;
    }
    if (draft.phone.trim().length < 5) {
      setFormMessage("Write the contact number.");
      return;
    }
    setInstructors((items) => [...items, { ...draft, id: `instructor-${Date.now()}`, name: draft.name.trim(), school: draft.school.trim(), location: draft.location.trim(), pricePerHour: draft.pricePerHour.trim(), discount: draft.discount.trim(), phone: draft.phone.trim(), whatsapp: draft.whatsapp.trim(), availability: draft.availability.trim(), experience: draft.experience.trim(), rating: draft.rating.trim() }]);
    setDraft({ ...emptyInstructor, location: current ? [current.details.city, current.details.postcode].filter(Boolean).join(", ") : "", transmission: current?.details.transmission === "Automatic" ? "Automatic" : "Manual" });
    setFormMessage("");
  }

  async function send() {
    if (!current) return;
    if (instructors.length === 0) {
      setMessage("Add at least one instructor.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, action: "driving_instructors", instructors }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setMessage(body?.message || "Those instructors could not be sent.");
      return;
    }
    setMessage("Instructors sent. The member has been notified.");
    await load();
  }

  async function saveStatus() {
    if (!current) return;
    setPending(true);
    const response = await fetch("/api/admin/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(status === "completed" ? { id: current.id, action: "complete", summary: "Driving lesson request completed.", assignee: current.details.chosenInstructorName || "" } : { id: current.id, action: "driving_status", status }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setPending(false);
    if (!response.ok) {
      setMessage(body?.message || "That status could not be saved.");
      return;
    }
    setMessage(body?.message || "Status updated.");
    await load();
    if (status === "completed") setSelectedId("");
  }

  return (
    <div className="grid gap-5">
      <header>
        <p className="text-[10px] font-bold tracking-[0.14em] text-muted">SUPPORT TEAM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-[-0.04em]">Driving Lesson Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Open a request, search for qualified DVSA-approved instructors near the member’s postcode, and send one or more options. Prefer competitive hourly rates, flexible times, good pass rates, and coverage of that postcode.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => { setTab("open"); setSelectedId(""); }} className={`h-11 rounded-full px-4 text-sm font-semibold ${tab === "open" ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>Open{openRequests.length ? ` · ${openRequests.length}` : ""}</button>
        <button type="button" onClick={() => { setTab("done"); setSelectedId(""); }} className={`h-11 rounded-full px-4 text-sm font-semibold ${tab === "done" ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>Completed{doneRequests.length ? ` · ${doneRequests.length}` : ""}</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a name or email" className="h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
        <input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="Filter by city or postcode" className="h-12 rounded-2xl border border-border bg-surface px-4 text-sm" />
      </div>
      {message && !current ? <p className="text-sm font-medium">{message}</p> : null}
      <ul className="grid gap-2">
        {listed.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => open(item)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-left">
              <span>
                <span className="block text-sm font-semibold">{item.fullName || "Member"}</span>
                <span className="block text-xs text-muted">{item.email || "No email"} · {[item.details.city, item.details.postcode].filter(Boolean).join(", ") || "Location not given"}</span>
              </span>
              <span className="text-xs font-semibold text-primary">{drivingStatusLabel(item.status)}</span>
            </button>
          </li>
        ))}
        {listed.length === 0 ? <li className="rounded-xl border border-border bg-surface p-4 text-sm text-muted">{tab === "done" ? "No completed driving lesson requests match that filter." : "No open driving lesson requests match that filter."}</li> : null}
      </ul>
      {current ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/45 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`${current.fullName || "Member"} driving lesson request`}>
          <button type="button" className="absolute inset-0 cursor-default" aria-label="Close driving lesson request" onClick={() => setSelectedId("")} />
          <div className="relative z-10 max-h-[92vh] w-[min(96vw,52rem)] overflow-y-auto rounded-[1.5rem] bg-surface p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{current.fullName || current.details.name || "Member"}</h2>
                <p className="text-sm text-muted">{current.email || current.details.email || "No email"}</p>
                <p className="mt-1 text-xs font-semibold text-primary">{drivingStatusLabel(current.status)}</p>
              </div>
              <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setSelectedId("")}>Close</button>
            </div>
            {message ? <p className="mb-3 text-sm font-medium">{message}</p> : null}
            <dl className="grid gap-3 sm:grid-cols-2">
              {category.fields.map((field) => (
                <div key={field.key} className="rounded-xl bg-card px-3 py-2">
                  <dt className="text-[10px] font-bold tracking-wide text-muted">{field.label.toUpperCase()}</dt>
                  <dd className="mt-1 text-sm">{fieldValue(current.details, field.key)}</dd>
                </div>
              ))}
            </dl>
            {current.details.chosenInstructorName ? <p className="mt-4 text-sm font-semibold">Chosen instructor: {current.details.chosenInstructorName}</p> : null}
            <section className="mt-5 grid gap-3">
              <h3 className="text-sm font-semibold">Instructors for this member</h3>
              {instructors.length === 0 ? <p className="text-sm text-muted">Add each instructor with the hourly rate and any block booking discount.</p> : (
                <ul className="grid gap-2">
                  {instructors.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 rounded-xl border border-border px-3 py-2 text-sm">
                      <span>
                        <span className="block font-semibold">{item.name}</span>
                        <span className="block text-muted">{[item.school, item.location, item.transmission, item.pricePerHour ? `£${item.pricePerHour.replace(/^£/, "")}/hour` : ""].filter(Boolean).join(" · ")}</span>
                        {item.discount ? <span className="block">Discount: {item.discount}</span> : null}
                        <span className="block">Phone: {item.phone}{item.whatsapp ? ` · WhatsApp: ${item.whatsapp}` : ""}</span>
                        {item.availability ? <span className="block">Availability: {item.availability}</span> : null}
                        {item.experience ? <span className="block">Experience: {item.experience}</span> : null}
                        {item.rating ? <span className="block">Rating: {item.rating}</span> : null}
                      </span>
                      {finished(current) ? null : <button type="button" className="text-xs font-semibold text-[#c2414a]" onClick={() => setInstructors((rows) => rows.filter((row) => row.id !== item.id))}>Remove</button>}
                    </li>
                  ))}
                </ul>
              )}
              {finished(current) ? null : (
                <>
                  <div className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-2">
                    <input value={draft.name} onChange={(event) => setDraft((value) => ({ ...value, name: event.target.value }))} placeholder="Instructor name" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.school} onChange={(event) => setDraft((value) => ({ ...value, school: event.target.value }))} placeholder="Driving school, if applicable" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.location} onChange={(event) => setDraft((value) => ({ ...value, location: event.target.value }))} placeholder="Location" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <select value={draft.transmission} onChange={(event) => setDraft((value) => ({ ...value, transmission: event.target.value as DrivingInstructor["transmission"] }))} className="h-11 rounded-xl border border-border bg-background px-3 text-sm">
                      <option>Manual</option>
                      <option>Automatic</option>
                      <option>Manual and automatic</option>
                    </select>
                    <input value={draft.pricePerHour} onChange={(event) => setDraft((value) => ({ ...value, pricePerHour: event.target.value }))} placeholder="Price per hour" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.discount} onChange={(event) => setDraft((value) => ({ ...value, discount: event.target.value }))} placeholder="Block booking discount, if available" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.phone} onChange={(event) => setDraft((value) => ({ ...value, phone: event.target.value }))} placeholder="Contact number" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.whatsapp} onChange={(event) => setDraft((value) => ({ ...value, whatsapp: event.target.value }))} placeholder="WhatsApp number, if available" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.availability} onChange={(event) => setDraft((value) => ({ ...value, availability: event.target.value }))} placeholder="Availability" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.experience} onChange={(event) => setDraft((value) => ({ ...value, experience: event.target.value }))} placeholder="Years of experience" className="h-11 rounded-xl border border-border bg-background px-3 text-sm" />
                    <input value={draft.rating} onChange={(event) => setDraft((value) => ({ ...value, rating: event.target.value }))} placeholder="Student rating or reviews, optional" className="h-11 rounded-xl border border-border bg-background px-3 text-sm sm:col-span-2" />
                    {formMessage ? <p className="text-sm font-medium sm:col-span-2">{formMessage}</p> : null}
                    <button type="button" className="h-10 w-fit rounded-full border border-border px-4 text-sm font-semibold" onClick={addInstructor}>Add instructor</button>
                  </div>
                  <button type="button" disabled={pending} className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60" onClick={() => void send()}>{pending ? "Sending…" : "Send instructors and notify the member"}</button>
                </>
              )}
            </section>
            {finished(current) ? null : (
              <section className="mt-5 flex flex-wrap items-end gap-3">
                <label className="grid gap-1 text-sm font-semibold">
                  Status
                  <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-background px-3 text-sm font-medium">
                    <option value="submitted">Pending</option>
                    <option value="instructor_assigned">Instructor assigned</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <button type="button" disabled={pending} className="h-11 rounded-full border border-border px-4 text-sm font-semibold disabled:opacity-60" onClick={() => void saveStatus()}>Update status</button>
              </section>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
