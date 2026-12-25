"use client";

import { useEffect, useMemo, useState } from "react";
import { emptyReport, parseReport, parseResources, skillsStatusLabel, skillsStatuses, type SkillsReport, type SkillsResource } from "@/lib/skills/catalog";
import type { ServiceRequest } from "@/lib/requests/shared";

export function SkillsDesk() {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [profession, setProfession] = useState("");
  const [skill, setSkill] = useState("");
  const [status, setStatus] = useState("");
  const [report, setReport] = useState<SkillsReport>(emptyReport);
  const [resources, setResources] = useState<SkillsResource[]>([{ label: "", url: "" }]);
  const [reply, setReply] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch("/api/admin/skills");
    const body = (await response.json()) as { requests?: ServiceRequest[]; message?: string };
    if (!response.ok) {
      setMessage(body.message || "Requests could not be loaded.");
      return;
    }
    setRequests(body.requests ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  const visible = useMemo(() => requests.filter((item) => {
    const haystack = `${item.fullName} ${item.email} ${item.details.reference ?? ""}`.toLowerCase();
    const matchesQuery = haystack.includes(query.trim().toLowerCase());
    const matchesProfession = !profession || (item.details.profession ?? "").toLowerCase().includes(profession.trim().toLowerCase());
    const matchesSkill = !skill || (item.details.skill ?? "").toLowerCase().includes(skill.trim().toLowerCase());
    const matchesStatus = !status || item.status === status;
    return matchesQuery && matchesProfession && matchesSkill && matchesStatus;
  }), [requests, query, profession, skill, status]);

  const current = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

  useEffect(() => {
    if (!current) return;
    setReport(parseReport(current.details.report) ?? emptyReport);
    const saved = parseResources(current.details.resources);
    setResources(saved.length ? saved : [{ label: "", url: "" }]);
    setReply("");
  }, [current]);

  async function act(payload: Record<string, unknown>) {
    if (!current) return;
    setMessage("");
    const response = await fetch("/api/admin/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: current.id, ...payload }),
    });
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    setMessage(body?.message || (response.ok ? "Saved." : "That update could not be saved."));
    if (response.ok) await load();
  }

  function setReportField(key: keyof SkillsReport, value: string) {
    setReport((currentReport) => ({ ...currentReport, [key]: value }));
  }

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">Skills Development Requests</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Review each request, prepare the personalised report, and notify the member when it is ready.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-4">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email, or reference" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <input value={profession} onChange={(event) => setProfession(event.target.value)} placeholder="Filter by profession" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <input value={skill} onChange={(event) => setSkill(event.target.value)} placeholder="Filter by skill" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm">
          <option value="">All statuses</option>
          {skillsStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      {message ? <p className="text-sm font-medium">{message}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <ul className="grid gap-2 self-start">
          {visible.length === 0 ? <li className="text-sm text-muted">No matching requests.</li> : visible.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => setSelected(item.id)} className={`w-full rounded-2xl border p-3 text-left ${current?.id === item.id ? "border-primary bg-lavender" : "border-border bg-surface"}`}>
                <span className="block text-sm font-semibold">{item.fullName || item.email}</span>
                <span className="mt-1 block text-xs text-muted">{item.details.reference} · {item.details.skill}</span>
                <span className="mt-1 block text-xs">{skillsStatusLabel(item.status)}</span>
              </button>
            </li>
          ))}
        </ul>
        {current ? (
          <div className="grid gap-5">
            <section className="rounded-2xl border border-border bg-surface p-4 text-sm leading-6">
              <p className="font-semibold">{current.fullName || current.email}</p>
              <p>{current.email}</p>
              <p>Reference {current.details.reference}</p>
              <p>{current.details.profession} · {current.details.experienceCountry} · {current.details.experienceYears}</p>
              <p>{current.details.goal}</p>
              <p>Skill: {current.details.skill}</p>
              <p>{current.details.method} · {current.details.schedule} · {current.details.duration} · {current.details.qualification}</p>
              <label className="mt-3 grid gap-1 font-semibold">Status
                <select value={skillsStatuses.some((item) => item.value === current.status) ? current.status : "submitted"} onChange={(event) => void act({ action: "status", status: event.target.value })} className="h-11 rounded-xl border border-border bg-background px-3 font-normal">
                  {skillsStatuses.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
            </section>
            <section className="grid gap-3">
              <h2 className="text-lg font-semibold">Reply to the member</h2>
              <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={3} className="rounded-xl border border-border bg-surface px-3 py-2 text-sm" />
              <button type="button" className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act({ action: "reply", reply })}>Send reply</button>
              {current.messages.map((item) => <p key={item.id} className="text-sm"><span className="font-semibold">{item.name}</span> · {item.body}</p>)}
            </section>
            <section className="grid gap-3">
              <h2 className="text-lg font-semibold">Supporting documents or links</h2>
              {resources.map((item, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-2">
                  <input value={item.label} onChange={(event) => setResources((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, label: event.target.value } : row))} placeholder="Label" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
                  <input value={item.url} onChange={(event) => setResources((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, url: event.target.value } : row))} placeholder="https://" className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
                </div>
              ))}
              <div className="flex gap-2">
                <button type="button" className="h-10 rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setResources((rows) => [...rows, { label: "", url: "" }])}>Add link</button>
                <button type="button" className="h-10 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground" onClick={() => void act({ action: "resources", resources })}>Save links</button>
              </div>
            </section>
            <section className="grid gap-3">
              <h2 className="text-lg font-semibold">Personalised report</h2>
              {([
                ["careerAssessment", "Career Assessment"],
                ["skillOverview", "Skill Overview"],
                ["roadmap", "Step-by-Step Learning Roadmap"],
                ["opportunities", "Career Opportunities"],
                ["outlook", "Employment Outlook"],
                ["advice", "Professional Advice"],
                ["recommendations", "SettlingIn Recommendations"],
                ["funding", "Funding or free training"],
              ] as const).map(([key, label]) => (
                <label key={key} className="grid gap-1 text-sm font-semibold">{label}
                  <textarea value={report[key]} onChange={(event) => setReportField(key, event.target.value)} rows={3} className="rounded-xl border border-border bg-surface px-3 py-2 font-normal" />
                </label>
              ))}
              <h3 className="font-semibold">Recommended Training Providers</h3>
              {report.providers.map((provider, index) => (
                <div key={index} className="grid gap-2 md:grid-cols-2">
                  {(["name", "course", "duration", "method", "qualification"] as const).map((key) => (
                    <input key={key} value={provider[key]} onChange={(event) => setReport((currentReport) => ({ ...currentReport, providers: currentReport.providers.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: event.target.value } : row) }))} placeholder={key} className="h-11 rounded-xl border border-border bg-surface px-3 text-sm" />
                  ))}
                </div>
              ))}
              <button type="button" className="h-10 w-fit rounded-full border border-border px-3 text-sm font-semibold" onClick={() => setReport((currentReport) => ({ ...currentReport, providers: [...currentReport.providers, { name: "", course: "", duration: "", method: "", qualification: "" }] }))}>Add provider</button>
              <div className="grid gap-2 md:grid-cols-2">
                {([
                  ["courseFee", "Course Fee"],
                  ["examinationFee", "Examination Fee"],
                  ["certificationFee", "Certification Fee"],
                  ["registrationFee", "Registration Fee"],
                  ["studyMaterials", "Study Materials"],
                  ["equipment", "Equipment or Tools"],
                  ["totalCost", "Total Estimated Cost"],
                  ["salaryEntry", "Entry Level salary"],
                  ["salaryMid", "Mid-Level salary"],
                  ["salarySenior", "Senior Level salary"],
                ] as const).map(([key, label]) => (
                  <label key={key} className="grid gap-1 text-sm font-semibold">{label}
                    <input value={report[key]} onChange={(event) => setReportField(key, event.target.value)} className="h-11 rounded-xl border border-border bg-surface px-3 font-normal" />
                  </label>
                ))}
              </div>
              <button type="button" className="h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void act({ action: "report", report })}>Save report and notify member</button>
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
