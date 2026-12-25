"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { countries } from "@/content/onboarding";
import { Button } from "@/components/ui/button";
import { durationOptions, experienceOptions, goalOptions, methodOptions, qualificationOptions, scheduleOptions, skillSuggestions } from "@/lib/skills/catalog";

const empty = {
  profession: "",
  experienceCountry: "",
  experienceYears: "",
  goal: "",
  skill: "",
  method: "",
  schedule: "",
  duration: "",
  qualification: "",
};

export function SkillsRequestForm() {
  const [values, setValues] = useState(empty);
  const [openSkills, setOpenSkills] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [reference, setReference] = useState("");

  const suggestions = useMemo(() => {
    const query = values.skill.trim().toLowerCase();
    if (!query) return skillSuggestions.slice(0, 8);
    return skillSuggestions.filter((item) => item.toLowerCase().includes(query)).slice(0, 8);
  }, [values.skill]);

  function set(key: keyof typeof empty, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const response = await fetch("/api/skills/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; reference?: string } | null;
    setPending(false);
    if (!response.ok) {
      setError(body?.message ?? "The request could not be saved.");
      return;
    }
    setDone(body?.message ?? "Thank you! Your Skills Development Request has been submitted successfully.");
    setReference(body?.reference ?? "");
    setValues(empty);
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-12 md:px-8">
        <p className="text-base leading-7">{done}</p>
        {reference ? <p className="mt-3 text-sm font-semibold">Request reference {reference}</p> : null}
        <Link href="/skills-development/requests" className="mt-6 inline-flex text-sm font-semibold text-primary">My Skills Development Requests</Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-2xl gap-8 px-5 py-12 md:px-8">
      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Career Background</h2>
        <label className="grid gap-1 text-sm font-semibold">What is your current profession?
          <input value={values.profession} onChange={(event) => set("profession", event.target.value)} placeholder="Teacher, Accountant, Electrician, Nurse, Student, Unemployed" className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Which country did you gain your experience in?
          <select value={values.experienceCountry} onChange={(event) => set("experienceCountry", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose a country</option>
            {countries.map((country) => <option key={country.code} value={country.name}>{country.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">How many years of experience do you have?
          <select value={values.experienceYears} onChange={(event) => set("experienceYears", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose experience</option>
            {experienceOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Are you looking to:
          <select value={values.goal} onChange={(event) => set("goal", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose one</option>
            {goalOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Skill Selection</h2>
        <label className="grid gap-1 text-sm font-semibold">What skill would you like to learn?
          <input
            value={values.skill}
            onChange={(event) => { set("skill", event.target.value); setOpenSkills(true); }}
            onFocus={() => setOpenSkills(true)}
            placeholder="Cybersecurity, Plumbing, Nursing, Digital Marketing"
            className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal"
            required
            autoComplete="off"
          />
          {openSkills && suggestions.length ? (
            <ul className="mt-1 max-h-56 overflow-auto rounded-2xl border border-border bg-surface py-2 shadow-sm">
              {suggestions.map((item) => (
                <li key={item}>
                  <button type="button" className="block w-full px-4 py-2 text-left text-sm font-normal hover:bg-lavender" onClick={() => { set("skill", item); setOpenSkills(false); }}>{item}</button>
                </li>
              ))}
            </ul>
          ) : null}
        </label>
      </section>

      <section className="grid gap-4">
        <h2 className="text-xl font-semibold">Learning Preferences</h2>
        <label className="grid gap-1 text-sm font-semibold">Preferred Learning Method
          <select value={values.method} onChange={(event) => set("method", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose a method</option>
            {methodOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Preferred Study Schedule
          <select value={values.schedule} onChange={(event) => set("schedule", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose a schedule</option>
            {scheduleOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Preferred Course Duration
          <select value={values.duration} onChange={(event) => set("duration", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose a duration</option>
            {durationOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">Preferred Qualification
          <select value={values.qualification} onChange={(event) => set("qualification", event.target.value)} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-normal" required>
            <option value="">Choose a qualification</option>
            {qualificationOptions.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </section>

      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" disabled={pending} className="min-h-12">Submit Request</Button>
      <Link href="/skills-development/requests" className="text-sm font-semibold text-primary">My Skills Development Requests</Link>
    </form>
  );
}
