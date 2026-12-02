"use client";

import { Briefcase, Loader2, MapPin, Phone, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LocationFields } from "@/components/accommodation/location-fields";
import { FieldMessage } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { currentAccount } from "@/lib/auth/client";
import { loadCareerActivity, readCareerActivity, writeCareerActivity, type SavedAgency } from "@/lib/recruitment/activity";
import { matchAgencies, type AgencyMatch } from "@/lib/recruitment/match";
import { careerResources, guideFor } from "@/lib/recruitment/guidance";
import { employmentTypes, experienceLevels, jobTypes, rightToWorkOptions, type ExperienceLevel, type RightToWork } from "@/lib/recruitment/options";
import { recruitmentSearchSchema, type RecruitmentSearchInput } from "@/lib/recruitment/schema";
import { useRouter } from "next/navigation";

const disclaimer = "SettlingIN is not a recruitment agency and does not employ candidates directly. We connect users with trusted third-party recruitment agencies and provide guidance to help newcomers navigate the UK job market. Employment decisions are made solely by the recruitment agencies and employers.";

type Draft = {
  city: string;
  area: string;
  postcode: string;
  jobTypes: string[];
  employmentTypes: string[];
  experience: string;
  rightToWork: string;
};

const empty: Draft = { city: "", area: "", postcode: "", jobTypes: [], employmentTypes: [], experience: "", rightToWork: "" };

export function RecruitmentSearch() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [draft, setDraft] = useState<Draft>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [searched, setSearched] = useState<RecruitmentSearchInput | null>(null);
  const [matches, setMatches] = useState<AgencyMatch[]>([]);
  const [saved, setSaved] = useState<SavedAgency[]>([]);

  useEffect(() => {
    void currentAccount().then(async (account) => {
      if (!account) {
        router.replace("/login?next=/recruitment");
        return;
      }
      if (!account.emailVerified) {
        router.replace("/verify-email");
        return;
      }
      setEmail(account.email);
      const activity = await loadCareerActivity(account.email);
      setSaved(activity.saved);
      setReady(true);
    });
  }, [router]);

  function toggle(list: "jobTypes" | "employmentTypes", value: string) {
    setDraft((current) => {
      const has = current[list].includes(value);
      return { ...current, [list]: has ? current[list].filter((item) => item !== value) : [...current[list], value] };
    });
    setErrors((current) => ({ ...current, [list]: "" }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const parsed = recruitmentSearchSchema.safeParse(draft);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    setPending(true);
    setErrors({});
    const pointResponse = await fetch(`/api/locations/point?city=${encodeURIComponent(parsed.data.city)}&area=${encodeURIComponent(parsed.data.area)}&postcode=${encodeURIComponent(parsed.data.postcode)}`).catch(() => null);
    const pointBody = pointResponse ? ((await pointResponse.json().catch(() => null)) as { point?: { latitude: number; longitude: number } | null } | null) : null;
    const nextMatches = matchAgencies(parsed.data, pointBody?.point ?? null);
    setMatches(nextMatches);
    setSearched(parsed.data);
    if (email) {
      const current = readCareerActivity(email);
      writeCareerActivity(email, {
        searches: [{ ...parsed.data, id: `JOB-${Date.now().toString(36)}`, createdAt: new Date().toISOString() }, ...current.searches.filter((item) => item.city !== parsed.data.city || item.jobTypes.join() !== parsed.data.jobTypes.join())],
        saved: current.saved,
      });
    }
    setPending(false);
    document.getElementById("recruitment-results")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function toggleSave(match: AgencyMatch) {
    if (!email) return;
    const id = match.office?.id ?? match.agency.id;
    const current = readCareerActivity(email);
    const exists = current.saved.some((item) => item.id === id);
    const nextSaved = exists
      ? current.saved.filter((item) => item.id !== id)
      : [{ id, name: match.agency.name, detail: match.office ? `${match.office.address}` : "Use the office finder for a local branch", website: match.agency.website, phone: match.office?.phone ?? "", savedAt: new Date().toISOString() }, ...current.saved];
    writeCareerActivity(email, { searches: current.searches, saved: nextSaved });
    setSaved(nextSaved);
  }

  if (!ready) return <p className="px-5 py-16 text-center text-muted">Opening recruitment support…</p>;

  const blocked = searched && searched.rightToWork !== "Yes";

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-5 py-10 md:px-8">
      <p className="rounded-[1.5rem] border border-border bg-lavender px-5 py-4 text-sm leading-6">{disclaimer}</p>
      <form onSubmit={onSubmit} className="grid gap-6" noValidate>
        <Section title="Where do you want to work?" reduce={Boolean(reduce)}>
          <LocationFields
            value={{ city: draft.city, area: draft.area, postcodeDistrict: draft.postcode }}
            errors={{ city: errors.city, area: errors.area, postcodeDistrict: errors.postcode }}
            labels={{ city: "City", area: "Area", postcode: "Postcode (optional)", postcodePlaceholder: "Optional. Search or type a postcode" }}
            onChange={(next) => {
              setDraft((current) => ({ ...current, city: next.city, area: next.area, postcode: next.postcodeDistrict }));
              setErrors((current) => ({ ...current, city: "", area: "", postcode: "" }));
            }}
          />
        </Section>
        <Section title="What type of work are you looking for?" reduce={Boolean(reduce)} delay={0.05}>
          <ChipSet label="Job types" values={draft.jobTypes} options={jobTypes} onToggle={(value) => toggle("jobTypes", value)} error={errors.jobTypes} />
          <ChipSet label="Employment type" values={draft.employmentTypes} options={employmentTypes} onToggle={(value) => toggle("employmentTypes", value)} error={errors.employmentTypes} />
          <RadioSet label="Experience level" name="experience" value={draft.experience} options={experienceLevels} error={errors.experience} onChange={(experience) => { setDraft((current) => ({ ...current, experience })); setErrors((current) => ({ ...current, experience: "" })); }} />
          <RadioSet label="Do you currently have permission to work in the UK?" name="rightToWork" value={draft.rightToWork} options={rightToWorkOptions} error={errors.rightToWork} onChange={(rightToWork) => { setDraft((current) => ({ ...current, rightToWork })); setErrors((current) => ({ ...current, rightToWork: "" })); }} />
        </Section>
        <Button type="submit" className="min-h-14 w-full text-base" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Briefcase className="h-4 w-4" aria-hidden="true" />}
          {pending ? "Looking for agencies" : "Find recruitment agencies"}
        </Button>
      </form>

      <div id="recruitment-results" className="grid gap-4 scroll-mt-24">
        {pending ? <p className="rounded-[1.5rem] border border-border bg-surface px-5 py-8 text-center text-sm text-muted">Checking agencies that cover this kind of work…</p> : null}
        {blocked ? <RightToWorkNotice status={searched.rightToWork} /> : null}
        {searched && !blocked ? (
          <section className="grid gap-4" aria-live="polite">
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">Agencies near {searched.area}, {searched.city}</h2>
            <p className="text-sm leading-6 text-muted">These organisations recruit in the UK. SettlingIN does not interview you or offer you the job. Contact the agency directly, and take your right-to-work documents.</p>
            {matches.length === 0 ? <p className="rounded-[1.5rem] border border-border bg-surface px-5 py-6 text-sm leading-6">No listed agency covers that mix of work near this place yet. Try a nearby city, or use the career resources below and the official National Careers Service.</p> : null}
            {matches.map((match) => {
              const id = match.office?.id ?? match.agency.id;
              const savedHere = saved.some((item) => item.id === id);
              const directions = match.office ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(match.office.address)}` : match.agency.finderUrl;
              return (
                <article key={id} className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-xl font-semibold">{match.agency.name}</h3>
                    <span className="rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-primary">{match.distanceKm === null ? "UK-wide" : `About ${match.distanceKm} km`}</span>
                  </div>
                  <p className="text-sm leading-6 text-muted">{match.agency.summary}</p>
                  <p className="flex items-start gap-2 text-sm leading-6"><MapPin className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />{match.office ? match.office.address : "Offices across the UK. Use the office finder for the branch address and phone number."}</p>
                  <p className="text-sm leading-6"><span className="font-semibold">Recruits for: </span>{match.agency.roles.filter((role) => searched.jobTypes.includes(role)).join(", ") || match.agency.roles.slice(0, 4).join(", ")}</p>
                  {match.office?.phone ? <p className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4" aria-hidden="true" />{match.office.phone}</p> : null}
                  {match.agency.email ? <p className="text-sm">Email: <a className="font-semibold text-primary" href={`mailto:${match.agency.email}`}>{match.agency.email}</a></p> : null}
                  <p className="text-sm text-muted">Office hours: {match.agency.hours}</p>
                  <div className="flex flex-wrap gap-2">
                    <a className="inline-flex min-h-12 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" href={match.agency.website} target="_blank" rel="noreferrer">Visit website</a>
                    {match.office?.phone ? <a className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-semibold" href={`tel:${match.office.phone.replace(/\s/g, "")}`}>Call agency</a> : null}
                    <a className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-semibold" href={directions} target="_blank" rel="noreferrer">Get directions</a>
                    <button type="button" className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-semibold" aria-pressed={savedHere} onClick={() => toggleSave(match)}>{savedHere ? "Saved" : "Save agency"}</button>
                  </div>
                </article>
              );
            })}
          </section>
        ) : null}
      </div>

      {searched && !blocked ? (
        <section className="grid gap-4">
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">Useful guidance for this work</h2>
          {searched.jobTypes.map((job) => {
            const guide = guideFor(job, searched.experience as ExperienceLevel);
            return (
              <article key={job} className="grid gap-2 rounded-[1.75rem] border border-border bg-surface p-5">
                <h3 className="text-lg font-semibold">{job}</h3>
                <p className="text-sm leading-6"><span className="font-semibold">Pay: </span>{guide.pay}</p>
                <p className="text-sm leading-6"><span className="font-semibold">Experience: </span>{guide.experience}</p>
                <p className="text-sm leading-6"><span className="font-semibold">Qualifications: </span>{guide.qualifications}</p>
                <p className="text-sm leading-6"><span className="font-semibold">Hiring process: </span>{guide.process}</p>
                <p className="text-sm leading-6"><span className="font-semibold">How long it often takes: </span>{guide.timing}</p>
                <ul className="grid gap-1 text-sm leading-6">{guide.tips.map((tip) => <li key={tip}>• {tip}</li>)}</ul>
              </article>
            );
          })}
        </section>
      ) : null}

      <section className="grid gap-3">
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">Career resources</h2>
        <ul className="grid gap-3">
          {careerResources.map((item) => (
            <li key={item.href}>
              <a href={item.href} target="_blank" rel="noreferrer" className="block rounded-[1.35rem] border border-border bg-surface p-4 transition hover:-translate-y-0.5">
                <p className="font-semibold">{item.title}</p>
                <p className="mt-1 text-sm text-muted">{item.body}</p>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <p className="flex items-start gap-2 text-sm leading-6 text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{disclaimer}</p>
    </div>
  );
}

function RightToWorkNotice({ status }: { status: RightToWork }) {
  return (
    <section className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-5" role="status">
      <h2 className="text-xl font-semibold">You need permission before an agency can place you</h2>
      <p className="text-sm leading-6">You answered “{status}”. Employers and agencies must check that a person has the legal right to work in the UK before employment starts. SettlingIN will not recommend agencies for roles you may not be eligible to do.</p>
      <p className="text-sm leading-6">Read the official guidance, then come back and update this answer if your permission is confirmed.</p>
      <div className="flex flex-wrap gap-2">
        <a className="inline-flex min-h-12 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" href="https://www.gov.uk/legal-right-work-uk" target="_blank" rel="noreferrer">Right to work on GOV.UK</a>
        <a className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-semibold" href="https://www.gov.uk/prove-right-to-work" target="_blank" rel="noreferrer">Prove your right to work</a>
        <a className="inline-flex min-h-12 items-center rounded-full border border-border px-4 text-sm font-semibold" href="https://www.gov.uk/check-uk-visa" target="_blank" rel="noreferrer">Check a visa</a>
      </div>
    </section>
  );
}

function Section({ title, children, reduce, delay = 0 }: { title: string; children: React.ReactNode; reduce: boolean; delay?: number }) {
  return (
    <motion.fieldset initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : delay }} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-7">
      <legend className="px-1 text-lg font-semibold">{title}</legend>
      {children}
    </motion.fieldset>
  );
}

function ChipSet({ label, values, options, onToggle, error }: { label: string; values: string[]; options: readonly string[]; onToggle: (value: string) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = values.includes(option);
          return (
            <button key={option} type="button" aria-pressed={selected} onClick={() => onToggle(option)} className={`min-h-12 rounded-full border px-4 text-left text-sm font-semibold ${selected ? "border-primary bg-lavender text-primary" : "border-border bg-background"}`}>
              {option}
            </button>
          );
        })}
      </div>
      <FieldMessage id={`${label}-message`} error={error} />
    </fieldset>
  );
}

function RadioSet({ label, name, value, options, error, onChange }: { label: string; name: string; value: string; options: readonly string[]; error?: string; onChange: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = value === option;
          return (
            <label key={option} className={`inline-flex min-h-12 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold ${selected ? "border-primary bg-lavender text-primary" : "border-border bg-background"}`}>
              <input className="sr-only" type="radio" name={name} value={option} checked={selected} onChange={() => onChange(option)} />
              {option}
            </label>
          );
        })}
      </div>
      <FieldMessage id={`${name}-message`} error={error} />
    </fieldset>
  );
}
