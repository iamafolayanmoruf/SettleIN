"use client";

import { Briefcase, Check, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LocationFields } from "@/components/accommodation/location-fields";
import { FieldMessage } from "@/components/auth/fields";
import { Button, ButtonLink } from "@/components/ui/button";
import { currentAccount } from "@/lib/auth/client";
import { readCareerActivity, writeCareerActivity } from "@/lib/recruitment/activity";
import { employmentTypes, experienceLevels, jobTypes, rightToWorkOptions, type RightToWork } from "@/lib/recruitment/options";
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
  const [submitted, setSubmitted] = useState<(RecruitmentSearchInput & { id: string }) | null>(null);
  const [otherJob, setOtherJob] = useState("");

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
      setReady(true);
    });
  }, [router]);

  function toggle(list: "jobTypes" | "employmentTypes", value: string) {
    setDraft((current) => {
      const has = current[list].includes(value);
      return { ...current, [list]: has ? current[list].filter((item) => item !== value) : [...current[list], value] };
    });
    if (list === "jobTypes" && value === "Other") setOtherJob("");
    setErrors((current) => ({ ...current, [list]: "", otherJob: "" }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const otherSelected = draft.jobTypes.includes("Other");
    const written = otherJob.trim();
    if (otherSelected && written.length < 2) {
      setErrors({ otherJob: "Write the type of work you intend to do." });
      return;
    }
    const jobTypes = otherSelected ? [...draft.jobTypes.filter((item) => item !== "Other"), written] : draft.jobTypes;
    const parsed = recruitmentSearchSchema.safeParse({ ...draft, jobTypes });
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
    const id = `JOB-${Date.now().toString(36).toUpperCase()}`;
    if (email) {
      const current = readCareerActivity(email);
      writeCareerActivity(email, {
        searches: [{ ...parsed.data, id, createdAt: new Date().toISOString() }, ...current.searches],
        saved: current.saved,
      });
    }
    setSubmitted({ ...parsed.data, id });
    setPending(false);
    document.getElementById("recruitment-received")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  if (!ready) return <p className="px-5 py-16 text-center text-muted">Opening recruitment support…</p>;

  if (submitted) {
    return (
      <div id="recruitment-received" className="mx-auto flex max-w-xl flex-col items-center px-5 py-16 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-foreground">
          <Check className="h-8 w-8" aria-hidden="true" />
        </span>
        <h2 className="mt-6 text-4xl font-semibold tracking-[-0.04em]">Job request sent</h2>
        <p className="mt-4 text-lg leading-8 text-muted">Our team will get back to you within 7 days, and it may be sooner. We will send places where you can apply.</p>
        <p className="mt-4 text-sm font-semibold">Request {submitted.id}</p>
        <p className="mt-3 text-sm leading-6 text-muted">{submitted.area}, {submitted.city} · {submitted.jobTypes.join(", ")}</p>
        {submitted.rightToWork !== "Yes" ? <RightToWorkNotice status={submitted.rightToWork} /> : null}
        <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <ButtonLink href="/dashboard/bookings?category=job">Open Job Support</ButtonLink>
          <Button type="button" variant="secondary" onClick={() => { setSubmitted(null); setDraft(empty); setOtherJob(""); }}>Send another request</Button>
        </div>
      </div>
    );
  }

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
          {draft.jobTypes.includes("Other") ? (
            <label className="grid gap-2 text-sm font-semibold">
              Type of work
              <input
                value={otherJob}
                onChange={(event) => {
                  setOtherJob(event.target.value);
                  setErrors((current) => ({ ...current, otherJob: "" }));
                }}
                maxLength={80}
                placeholder="Write the type of work you intend to do"
                className="h-12 rounded-2xl border border-border bg-background px-4 text-sm font-normal"
                aria-invalid={Boolean(errors.otherJob)}
              />
              <FieldMessage id="other-job-message" error={errors.otherJob} />
            </label>
          ) : null}
          <ChipSet label="Employment type" values={draft.employmentTypes} options={employmentTypes} onToggle={(value) => toggle("employmentTypes", value)} error={errors.employmentTypes} />
          <RadioSet label="Experience level" name="experience" value={draft.experience} options={experienceLevels} error={errors.experience} onChange={(experience) => { setDraft((current) => ({ ...current, experience })); setErrors((current) => ({ ...current, experience: "" })); }} />
          <RadioSet label="Do you currently have permission to work in the UK?" name="rightToWork" value={draft.rightToWork} options={rightToWorkOptions} error={errors.rightToWork} onChange={(rightToWork) => { setDraft((current) => ({ ...current, rightToWork })); setErrors((current) => ({ ...current, rightToWork: "" })); }} />
        </Section>
        <Button type="submit" className="min-h-14 w-full text-base" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Briefcase className="h-4 w-4" aria-hidden="true" />}
          {pending ? "Submitting your request" : "Request for Agency"}
        </Button>
      </form>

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
