"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { FieldLabel, FieldMessage, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { accommodationTypes, budgets, cities, furnishedOptions, occupantOptions, stayLengths } from "@/lib/accommodation/options";
import { accommodationSchema } from "@/lib/accommodation/schema";
import { currentAccount } from "@/lib/auth/client";
import { individualTasks, loadChecklist, saveChecklist } from "@/lib/dashboard/model";

type Choice = "yes" | "no" | "";

type Draft = {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  accommodationType: string;
  budget: string;
  moveInDate: string;
  stayLength: string;
  occupants: string;
  furnished: string;
  billsIncluded: boolean;
  student: Choice;
  university: string;
  pets: Choice;
  parking: Choice;
  notes: string;
};

const empty: Draft = {
  fullName: "",
  email: "",
  phone: "",
  city: "",
  area: "",
  accommodationType: "",
  budget: "",
  moveInDate: "",
  stayLength: "",
  occupants: "",
  furnished: "",
  billsIncluded: false,
  student: "",
  university: "",
  pets: "",
  parking: "",
  notes: "",
};

export function AccommodationRequestForm() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState<Draft>(empty);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState<Record<string, string>>({});

  useEffect(() => {
    void currentAccount().then((account) => {
      if (!account) {
        router.replace("/login?next=/accommodation");
        return;
      }
      if (!account.emailVerified) {
        router.replace("/verify-email");
        return;
      }
      const name = [account.firstName, account.otherName, account.lastName].filter(Boolean).join(" ");
      setDraft((current) => ({ ...current, fullName: name, email: account.email, phone: account.phone }));
      setReady(true);
    });
  }, [router]);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setFieldError((current) => ({ ...current, [key]: "" }));
    setError("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload = {
      ...draft,
      student: draft.student === "yes" ? true : draft.student === "no" ? false : undefined,
      pets: draft.pets || undefined,
      parking: draft.parking || undefined,
    };
    const parsed = accommodationSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!next[key]) next[key] = issue.message;
      }
      setFieldError(next);
      setError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/accommodation/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    const body = (await response.json().catch(() => null)) as { message?: string; request?: { id: string } } | null;
    setPending(false);
    if (!response.ok || !body?.request) {
      setError(body?.message || "The request could not be sent. Try again in a moment.");
      return;
    }
    const tasks = loadChecklist(parsed.data.email, individualTasks, ["home"]);
    saveChecklist(parsed.data.email, tasks.map((task) => (task.id === "home" ? { ...task, done: true } : task)));
    router.push(`/accommodation/received?id=${encodeURIComponent(body.request.id)}`);
  }

  if (!ready) return <p className="px-5 py-16 text-center text-muted">Opening your request…</p>;

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-3xl gap-6 px-5 py-10 md:px-8" noValidate>
      <Section title="Personal information" delay={0} reduce={Boolean(reduce)}>
        <Field name="fullName" label="Full name" value={draft.fullName} error={fieldError.fullName} onChange={(value) => set("fullName", value)} autoComplete="name" />
        <Field name="email" label="Email address" type="email" value={draft.email} error={fieldError.email} onChange={(value) => set("email", value)} autoComplete="email" />
        <Field name="phone" label="Phone number" type="tel" value={draft.phone} error={fieldError.phone} onChange={(value) => set("phone", value)} autoComplete="tel" />
      </Section>

      <Section title="Location preferences" delay={0.05} reduce={Boolean(reduce)}>
        <PlaceField id="city" label="Which city are you looking to live in?" value={draft.city} error={fieldError.city} suggestions={cities} placeholder="Type any city, or pick a suggestion" onChange={(value) => set("city", value)} />
        <PlaceField id="area" label="Preferred area" optional value={draft.area} error={fieldError.area} suggestions={areaExamples} placeholder="Type any area, neighbourhood, or postcode" onChange={(value) => set("area", value)} />
      </Section>

      <Section title="The home" delay={0.1} reduce={Boolean(reduce)}>
        <SelectField name="accommodationType" label="Accommodation type" value={draft.accommodationType} options={accommodationTypes} error={fieldError.accommodationType} onChange={(value) => set("accommodationType", value)} />
        <SelectField name="budget" label="Monthly budget" value={draft.budget} options={budgets} error={fieldError.budget} onChange={(value) => set("budget", value)} />
        <Field name="moveInDate" label="Move-in date" type="date" value={draft.moveInDate} error={fieldError.moveInDate} onChange={(value) => set("moveInDate", value)} />
        <SelectField name="stayLength" label="Length of stay" value={draft.stayLength} options={stayLengths} error={fieldError.stayLength} onChange={(value) => set("stayLength", value)} />
        <SelectField name="occupants" label="Number of occupants" value={draft.occupants} options={occupantOptions} error={fieldError.occupants} onChange={(value) => set("occupants", value)} />
        <RadioField label="Furnished preference" name="furnished" value={draft.furnished} options={furnishedOptions} error={fieldError.furnished} onChange={(value) => set("furnished", value)} />
        <label className="flex min-h-12 items-center gap-3 rounded-2xl border border-border bg-background px-4 text-sm font-medium">
          <input type="checkbox" checked={draft.billsIncluded} onChange={(event) => set("billsIncluded", event.target.checked)} />
          I would prefer accommodation with bills included.
        </label>
      </Section>

      <Section title="A few more details" delay={0.15} reduce={Boolean(reduce)}>
        <RadioField label="Are you a student?" name="student" value={draft.student} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} error={fieldError.student} onChange={(value) => set("student", value as Choice)} />
        {draft.student === "yes" ? <Field name="university" label="University name" value={draft.university} error={fieldError.university} onChange={(value) => set("university", value)} placeholder="University of Manchester" /> : null}
        <RadioField label="Pet friendly?" name="pets" value={draft.pets} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} error={fieldError.pets} onChange={(value) => set("pets", value as Choice)} />
        <RadioField label="Parking required?" name="parking" value={draft.parking} options={[{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]} error={fieldError.parking} onChange={(value) => set("parking", value as Choice)} />
        <div>
          <FieldLabel htmlFor="notes" optional>Additional requirements</FieldLabel>
          <textarea id="notes" value={draft.notes} onChange={(event) => set("notes", event.target.value)} rows={5} placeholder="I would like accommodation close to public transport." className={textFieldClass("idle")} />
        </div>
      </Section>

      {error ? <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      <Button type="submit" className="min-h-14 w-full text-base" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {pending ? "Sending your request" : "Find My Accommodation"}
      </Button>
    </form>
  );
}

function Section({ title, children, delay, reduce }: { title: string; children: React.ReactNode; delay: number; reduce: boolean }) {
  return (
    <motion.fieldset initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : delay }} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-7">
      <legend className="px-1 text-lg font-semibold">{title}</legend>
      {children}
    </motion.fieldset>
  );
}

function Field({ name, label, value, onChange, error, type = "text", optional, placeholder, autoComplete }: { name: string; label: string; value: string; onChange: (value: string) => void; error?: string; type?: string; optional?: boolean; placeholder?: string; autoComplete?: string }) {
  return (
    <div>
      <FieldLabel htmlFor={name} optional={optional}>{label}</FieldLabel>
      <input id={name} name={name} type={type} value={value} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} className={textFieldClass(error ? "error" : "idle")} />
      <FieldMessage id={`${name}-message`} error={error} />
    </div>
  );
}

function SelectField({ name, label, value, options, error, onChange }: { name: string; label: string; value: string; options: readonly string[]; error?: string; onChange: (value: string) => void }) {
  return (
    <div>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <select id={name} name={name} value={value} aria-invalid={Boolean(error)} onChange={(event) => onChange(event.target.value)} className={textFieldClass(error ? "error" : "idle")}>
        <option value="">Choose one</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <FieldMessage id={`${name}-message`} error={error} />
    </div>
  );
}

function RadioField({ label, name, value, options, error, onChange }: { label: string; name: string; value: string; options: readonly (string | { value: string; label: string })[]; error?: string; onChange: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const item = typeof option === "string" ? { value: option, label: option } : option;
          const checked = value === item.value;
          return (
            <label key={item.value} className={`inline-flex min-h-12 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold ${checked ? "border-primary bg-lavender text-primary" : "border-border bg-background"}`}>
              <input className="sr-only" type="radio" name={name} value={item.value} checked={checked} onChange={() => onChange(item.value)} />
              {item.label}
            </label>
          );
        })}
      </div>
      <FieldMessage id={`${name}-message`} error={error} />
    </fieldset>
  );
}

const areaExamples = ["Stratford", "Canary Wharf", "Salford", "Peckham", "Luton", "Coventry City Centre"];

function tidyPlace(value: string, suggestions: readonly string[]) {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return suggestions.find((item) => item.toLowerCase() === trimmed.toLowerCase()) ?? trimmed;
}

function PlaceField({ id, label, value, error, suggestions, placeholder, optional, onChange }: { id: string; label: string; value: string; error?: string; suggestions: readonly string[]; placeholder: string; optional?: boolean; onChange: (value: string) => void }) {
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const typed = tidyPlace(query, suggestions);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [...suggestions];
    return suggestions.filter((item) => item.toLowerCase().includes(needle));
  }, [query, suggestions]);
  const showTyped = typed.length >= 2 && !suggestions.some((item) => item.toLowerCase() === typed.toLowerCase());

  useEffect(() => setQuery(value), [value]);

  function choose(next: string) {
    const tidy = tidyPlace(next, suggestions);
    onChange(tidy);
    setQuery(tidy);
    setOpen(false);
  }

  return (
    <div className="relative">
      <FieldLabel htmlFor={id} optional={optional}>{label}</FieldLabel>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={Boolean(error)}
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          choose(query);
          window.setTimeout(() => setOpen(false), 120);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          onChange(tidyPlace(event.target.value, suggestions));
          setOpen(true);
        }}
        className={textFieldClass(error ? "error" : "idle")}
      />
      {open ? (
        <ul id={listId} role="listbox" className="absolute z-10 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-surface p-2 shadow-[0_20px_50px_-30px_rgba(16,35,58,0.6)]">
          {showTyped ? (
            <li>
              <button type="button" role="option" aria-selected={value.toLowerCase() === typed.toLowerCase()} className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-semibold hover:bg-card" onMouseDown={(event) => event.preventDefault()} onClick={() => choose(typed)}>
                Use “{typed}”
              </button>
            </li>
          ) : null}
          {matches.map((item) => (
            <li key={item}>
              <button type="button" role="option" aria-selected={value === item} className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium hover:bg-card" onMouseDown={(event) => event.preventDefault()} onClick={() => choose(item)}>
                {item}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <FieldMessage id={`${id}-message`} error={error} />
    </div>
  );
}
