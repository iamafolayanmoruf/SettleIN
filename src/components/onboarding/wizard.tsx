"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Clock, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import {
  STEP_COUNT,
  accommodationOptions,
  airports,
  arrivalAirportLabel,
  buildChecklist,
  cities,
  countries,
  countryName,
  destinationLabel,
  emptyDraft,
  flagEmoji,
  formatArrival,
  loadDraft,
  reasons,
  recommendedServices,
  saveDraft,
  serviceOptions,
  vehicles,
  type OnboardingDraft,
} from "@/content/onboarding";
import { cn } from "@/lib/utils";
import { ArrivalCalendar } from "./calendar";
import { ArrivalIllustration } from "./illustration";
import { SearchSelect } from "./search-select";

function validate(draft: OnboardingDraft) {
  if (draft.step === 1 && !draft.countryCode) return "Choose the country you are travelling from.";
  if (draft.step === 2 && !draft.airport) return "Choose the airport you will arrive at.";
  if (draft.step === 2 && draft.airport === "OTHER" && draft.airportOther.trim().length < 2) {
    return "Tell us which airport.";
  }
  if (draft.step === 3 && !draft.city) return "Choose the city or town you are moving to.";
  if (draft.step === 3 && draft.city === "Other" && draft.cityOther.trim().length < 2) {
    return "Tell us the city or town.";
  }
  if (draft.step === 4 && !draft.reason) return "Choose the reason you are coming.";
  if (draft.step === 5 && !draft.arrivalDate) return "Choose the day you expect to arrive.";
  if (draft.step === 6 && !draft.pickup) return "Let us know if you want an airport pickup.";
  if (draft.step === 6 && draft.pickup === "yes" && !draft.vehicle) return "Choose a vehicle type.";
  if (draft.step === 7 && !draft.accommodation) return "Tell us where you will stay.";
  return "";
}

function ChoiceCard({
  selected,
  onClick,
  children,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "rounded-[1.25rem] border px-4 py-4 text-left transition duration-200",
        selected
          ? "border-primary bg-primary/5 shadow-[0_16px_40px_-24px_var(--primary)]"
          : "border-border bg-card hover:-translate-y-0.5 hover:shadow-[0_16px_40px_-28px_rgba(15,23,42,0.45)]",
      )}
    >
      {children}
    </button>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-background px-4 py-3">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full border border-border"
          aria-label={`Decrease ${label.toLowerCase()}`}
          onClick={() => onChange(Math.max(min, value - 1))}
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          className="w-10 bg-transparent text-center text-base font-semibold outline-none"
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value.replace(/[^\d]/g, ""));
            if (Number.isNaN(next)) return;
            onChange(Math.min(max, Math.max(min, next)));
          }}
        />
        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full border border-border"
          aria-label={`Increase ${label.toLowerCase()}`}
          onClick={() => onChange(Math.min(max, value + 1))}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function OnboardingWizard() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const skipSave = useRef(true);
  const [ready, setReady] = useState(false);
  const [hasPlan, setHasPlan] = useState(false);
  const [draft, setDraft] = useState<OnboardingDraft>(emptyDraft);
  const [direction, setDirection] = useState(1);
  const [error, setError] = useState("");
  const [airportQuery, setAirportQuery] = useState("");

  useEffect(() => {
    const saved = loadDraft();
    if (saved?.completed) {
      setHasPlan(true);
      setDraft({ ...saved, step: 0 });
    } else if (saved) {
      setDraft(saved);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveDraft(draft);
  }, [draft, ready]);

  useEffect(() => {
    if (!ready) return;
    scrollerRef.current?.scrollTo({ top: 0 });
    document.getElementById("onboarding-title")?.focus();
  }, [draft.step, ready]);

  function patch(partial: Partial<OnboardingDraft>) {
    setError("");
    setDraft((current) => ({ ...current, ...partial }));
  }

  function go(nextStep: number) {
    setDirection(nextStep > draft.step ? 1 : -1);
    setError("");
    setDraft((current) => {
      const next = { ...current, step: nextStep };
      if (nextStep === 8 && !current.servicesTouched) {
        next.services = [...recommendedServices(current)];
      }
      return next;
    });
  }

  function continueStep() {
    const message = validate(draft);
    if (message) {
      setError(message);
      return;
    }
    if (draft.step >= STEP_COUNT - 1) return;
    go(draft.step + 1);
  }

  function finish() {
    const completed = { ...draft, completed: true, step: STEP_COUNT - 1 };
    setDraft(completed);
    saveDraft(completed);
    void (async () => {
      const { currentAccount, markOnboardingComplete } = await import("@/lib/auth/client");
      const account = await currentAccount();
      if (account) {
        await markOnboardingComplete();
        router.push("/dashboard");
        return;
      }
      router.push("/create-account");
    })();
  }

  function startAgain() {
    setHasPlan(false);
    setError("");
    setDirection(1);
    setDraft({ ...emptyDraft, step: 1 });
  }

  const progress = ((draft.step + 1) / STEP_COUNT) * 100;
  const visibleAirports = airports.filter((airport) => {
    const needle = airportQuery.trim().toLowerCase();
    if (!needle) return true;
    return `${airport.name} ${airport.code}`.toLowerCase().includes(needle);
  });

  const titleClass =
    "step-title text-3xl font-semibold tracking-[-0.04em] text-balance outline-none sm:text-5xl sm:leading-[1.05]";

  return (
    <div
      className="mx-auto flex h-dvh w-full max-w-3xl flex-col px-5"
      onKeyDown={(event) => {
        if (event.key !== "Enter" || draft.step === 0 || draft.step === STEP_COUNT - 1) return;
        const target = event.target as HTMLElement;
        if (target.tagName === "BUTTON" || target.tagName === "TEXTAREA") return;
        if (target.getAttribute("aria-expanded") === "true") return;
        event.preventDefault();
        continueStep();
      }}
    >
      <header className="pt-5">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <div className="flex items-center gap-3">
            <p className="text-xs font-medium whitespace-nowrap text-muted sm:text-sm">
              {draft.step === 0 ? (hasPlan ? "Plan saved on this device" : "About 2 minutes") : `Step ${draft.step + 1} of ${STEP_COUNT}`}
            </p>
            <ThemeToggle />
          </div>
        </div>
        <div
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-card"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
          aria-label="Onboarding progress"
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
        </div>
      </header>

      <div ref={scrollerRef} className="flex flex-1 flex-col overflow-y-auto py-8">
        {!ready ? (
          <div className="mx-auto h-40 w-full max-w-md animate-pulse rounded-[1.75rem] bg-card" />
        ) : (
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={draft.step}
              custom={direction}
              className="my-auto"
              initial={reduce ? false : { opacity: 0, x: direction * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: direction * -24 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {draft.step === 0 ? (
                <div className="text-center">
                  <ArrivalIllustration />
                  <h1 id="onboarding-title" tabIndex={-1} className={`mt-8 ${titleClass}`}>
                    Welcome to SettlingIN 👋
                  </h1>
                  <p className="mx-auto mt-4 max-w-xl text-lg leading-8 text-muted">
                    Let&apos;s help you settle comfortably in the United Kingdom.
                  </p>
                  <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-muted">
                    Answer a few quick questions and we&apos;ll create your personalised UK settlement plan.
                  </p>
                  <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm font-medium">
                    <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                    Takes less than 2 minutes
                  </p>
                  <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    {hasPlan ? (
                      <ButtonLink href="/dashboard">Go to my dashboard</ButtonLink>
                    ) : (
                      <Button type="button" onClick={() => go(1)}>
                        Get Started
                      </Button>
                    )}
                    {hasPlan ? (
                      <Button type="button" variant="secondary" onClick={startAgain}>
                        Start again
                      </Button>
                    ) : (
                      <ButtonLink href="/login" variant="secondary">
                        Sign In
                      </ButtonLink>
                    )}
                  </div>
                  {hasPlan ? (
                    <p className="mt-4 text-sm text-muted">
                      <Link href="/login" className="font-semibold text-primary">
                        Sign in
                      </Link>
                    </p>
                  ) : null}
                </div>
              ) : null}

              {draft.step === 1 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Which country are you travelling from?
                  </h1>
                  <p className="mt-4 max-w-xl text-lg leading-8 text-muted">
                    This helps us personalise your experience and provide relevant guidance before you arrive in the UK.
                  </p>
                  <div className="mt-8">
                    <SearchSelect
                      label="Country"
                      placeholder="Search countries"
                      value={draft.countryCode}
                      error={error}
                      onChange={(countryCode) => patch({ countryCode })}
                      featured={["NG", "IN", "GH", "PK", "US", "CA", "AU"]}
                      options={countries.map((country) => ({
                        value: country.code,
                        label: country.name,
                        hint: flagEmoji(country.code),
                      }))}
                    />
                  </div>
                </div>
              ) : null}

              {draft.step === 2 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Which UK airport will you arrive at?
                  </h1>
                  <p className="mt-4 max-w-xl text-lg leading-8 text-muted">
                    We&apos;ll use this to help you with airport pickup, transport guidance, and arrival information.
                  </p>
                  <label className="mt-8 grid gap-2 text-sm font-medium">
                    Search airports
                    <input
                      value={airportQuery}
                      onChange={(event) => setAirportQuery(event.target.value)}
                      placeholder="Heathrow, Manchester…"
                      className="min-h-12 rounded-2xl border border-border bg-background px-4"
                    />
                  </label>
                  <div role="radiogroup" aria-label="Arrival airport" className="mt-4 grid gap-3 sm:grid-cols-2">
                    {visibleAirports.map((airport) => (
                      <ChoiceCard
                        key={airport.id}
                        selected={draft.airport === airport.id}
                        label={airport.id === "OTHER" ? "Other airport" : `${airport.name} ${airport.code}`}
                        onClick={() => patch({ airport: airport.id })}
                      >
                        <p className="text-sm font-semibold">
                          <span aria-hidden="true">✈ </span>
                          {airport.id === "OTHER" ? "Other" : airport.name}
                        </p>
                        {airport.id === "OTHER" ? null : <p className="mt-1 text-sm text-muted">{airport.code}</p>}
                      </ChoiceCard>
                    ))}
                  </div>
                  {visibleAirports.length === 0 ? <p className="mt-4 text-sm text-muted">No airports match that search.</p> : null}
                  {draft.airport === "OTHER" ? (
                    <label className="mt-4 grid gap-2 text-sm font-medium">
                      Which airport?
                      <input
                        value={draft.airportOther}
                        onChange={(event) => patch({ airportOther: event.target.value })}
                        placeholder="For example, East Midlands"
                        className="min-h-12 rounded-2xl border border-border bg-background px-4"
                      />
                    </label>
                  ) : null}
                </div>
              ) : null}

              {draft.step === 3 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Which city or town are you moving to?
                  </h1>
                  <p className="mt-4 max-w-xl text-lg leading-8 text-muted">
                    We&apos;ll recommend accommodation, jobs, transport, restaurants, grocery stores, healthcare services, and local support based on your destination.
                  </p>
                  <div className="mt-8 grid gap-4">
                    <SearchSelect
                      label="Destination"
                      placeholder="Search UK cities"
                      value={draft.city}
                      error={draft.city === "Other" ? undefined : error}
                      onChange={(city) => patch({ city })}
                      options={cities.map((city) => ({ value: city, label: city }))}
                    />
                    {draft.city === "Other" ? (
                      <label className="grid gap-2 text-sm font-medium">
                        City or town
                        <input
                          value={draft.cityOther}
                          onChange={(event) => patch({ cityOther: event.target.value })}
                          className="min-h-12 rounded-2xl border border-border bg-background px-4"
                          placeholder="For example, York"
                        />
                      </label>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {draft.step === 4 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Why are you coming to the UK?
                  </h1>
                  <div role="radiogroup" aria-label="Reason for moving" className="mt-8 grid gap-3 sm:grid-cols-2">
                    {reasons.map((reason) => (
                      <ChoiceCard
                        key={reason.id}
                        selected={draft.reason === reason.id}
                        label={reason.label}
                        onClick={() => patch({ reason: reason.id })}
                      >
                        <span className="text-2xl" aria-hidden="true">
                          {reason.emoji}
                        </span>
                        <p className="mt-2 font-semibold">{reason.label}</p>
                        {"note" in reason && reason.note ? <p className="mt-1 text-sm text-muted">{reason.note}</p> : null}
                      </ChoiceCard>
                    ))}
                  </div>
                </div>
              ) : null}

              {draft.step === 5 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    When will you arrive?
                  </h1>
                  <p className="mt-4 text-muted">
                    {draft.arrivalDate ? formatArrival(draft.arrivalDate) : "Choose a date. Flight details can wait if you do not have them yet."}
                  </p>
                  <div className="mt-6">
                    <ArrivalCalendar value={draft.arrivalDate} onChange={(arrivalDate) => patch({ arrivalDate })} />
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <label className="grid gap-2 text-sm font-medium">
                      Flight number <span className="font-normal text-muted">Optional</span>
                      <input
                        value={draft.flightNumber}
                        onChange={(event) => patch({ flightNumber: event.target.value.toUpperCase().slice(0, 8) })}
                        placeholder="BA075"
                        autoComplete="off"
                        className="min-h-12 rounded-2xl border border-border bg-background px-4 uppercase"
                      />
                    </label>
                    <label className="grid gap-2 text-sm font-medium">
                      Arrival time <span className="font-normal text-muted">Optional</span>
                      <input
                        type="time"
                        value={draft.arrivalTime}
                        onChange={(event) => patch({ arrivalTime: event.target.value })}
                        className="min-h-12 rounded-2xl border border-border bg-background px-4"
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {draft.step === 6 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Would you like us to arrange your airport pickup?
                  </h1>
                  <div role="radiogroup" aria-label="Airport pickup" className="mt-8 grid gap-3">
                    {[
                      ["yes", "✅", "Yes"],
                      ["later", "🤔", "Maybe Later"],
                      ["no", "❌", "No Thanks"],
                    ].map(([id, emoji, label]) => (
                      <ChoiceCard
                        key={id}
                        selected={draft.pickup === id}
                        label={label}
                        onClick={() => patch({ pickup: id as OnboardingDraft["pickup"] })}
                      >
                        <span className="mr-2" aria-hidden="true">
                          {emoji}
                        </span>
                        <span className="font-semibold">{label}</span>
                      </ChoiceCard>
                    ))}
                  </div>
                  {draft.pickup === "yes" ? (
                    <div className="mt-5 grid gap-3">
                      <Stepper
                        label="Passengers"
                        min={1}
                        max={8}
                        value={draft.passengers}
                        onChange={(passengers) => patch({ passengers })}
                      />
                      <Stepper
                        label="Luggage items"
                        min={0}
                        max={12}
                        value={draft.luggage}
                        onChange={(luggage) => patch({ luggage })}
                      />
                      <div>
                        <p className="text-sm font-medium">Preferred vehicle</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {vehicles.map((vehicle) => (
                            <button
                              key={vehicle}
                              type="button"
                              aria-pressed={draft.vehicle === vehicle}
                              onClick={() => patch({ vehicle })}
                              className={cn(
                                "min-h-11 rounded-full border px-4 text-sm font-semibold",
                                draft.vehicle === vehicle ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
                              )}
                            >
                              {vehicle}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="grid gap-2 text-sm font-medium">
                        Destination address <span className="font-normal text-muted">Optional</span>
                        <input
                          value={draft.pickupAddress}
                          onChange={(event) => patch({ pickupAddress: event.target.value })}
                          placeholder="First-night address, if you have it"
                          className="min-h-12 rounded-2xl border border-border bg-background px-4"
                        />
                      </label>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {draft.step === 7 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Do you already have accommodation?
                  </h1>
                  <div role="radiogroup" aria-label="Accommodation" className="mt-8 grid gap-3">
                    {accommodationOptions.map((option) => (
                      <ChoiceCard
                        key={option}
                        selected={draft.accommodation === option}
                        label={option}
                        onClick={() => patch({ accommodation: option })}
                      >
                        <span className="font-semibold">{option}</span>
                      </ChoiceCard>
                    ))}
                  </div>
                  {draft.accommodation === "No, I need help finding accommodation" ? (
                    <p className="mt-4 rounded-2xl bg-accent/10 px-4 py-3 text-sm text-foreground">
                      Accommodation assistance will be added to your recommended services.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {draft.step === 8 ? (
                <div>
                  <h1 id="onboarding-title" tabIndex={-1} className={titleClass}>
                    Which services would you like help with?
                  </h1>
                  <p className="mt-4 text-muted">Choose as many as you like. You can change these later.</p>
                  <div className="mt-8 grid gap-3 sm:grid-cols-2" role="group" aria-label="Services">
                    {serviceOptions.map((service) => {
                      const selected = draft.services.includes(service);
                      const suggested = recommendedServices(draft).includes(service);
                      return (
                        <ChoiceCard
                          key={service}
                          selected={selected}
                          label={service}
                          onClick={() => {
                            const services = selected
                              ? draft.services.filter((item) => item !== service)
                              : [...draft.services, service];
                            patch({ services, servicesTouched: true });
                          }}
                        >
                          <span className="flex items-start gap-3">
                            <span
                              className={cn(
                                "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border",
                                selected ? "border-primary bg-primary text-primary-foreground" : "border-border",
                              )}
                              aria-hidden="true"
                            >
                              {selected ? <Check className="h-3.5 w-3.5" /> : null}
                            </span>
                            <span>
                              <span className="font-medium">{service}</span>
                              {suggested ? <span className="mt-1 block text-xs font-semibold text-accent">Recommended for you</span> : null}
                            </span>
                          </span>
                        </ChoiceCard>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {draft.step === 9 ? <Summary draft={draft} /> : null}

              {error && draft.step !== 1 && draft.step !== 3 ? (
                <p role="alert" className="mt-4 text-sm text-danger">
                  {error}
                </p>
              ) : null}
              {error && draft.step === 3 && draft.city === "Other" ? (
                <p role="alert" className="mt-4 text-sm text-danger">
                  {error}
                </p>
              ) : null}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {ready && draft.step > 0 ? (
        <div className="shrink-0 -mx-5 border-t border-border bg-background/90 px-5 py-4 backdrop-blur">
          <div className="flex gap-3">
            <Button type="button" variant="secondary" onClick={() => go(draft.step - 1)}>
              Back
            </Button>
            {draft.step < STEP_COUNT - 1 ? (
              <Button type="button" className="flex-1" onClick={continueStep}>
                Continue
              </Button>
            ) : (
              <Button type="button" className="flex-1" onClick={finish}>
                Create Account
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Summary({ draft }: { draft: OnboardingDraft }) {
  const checklist = buildChecklist(draft);
  const rows = [
    ["Country", `${flagEmoji(draft.countryCode)} ${countryName(draft.countryCode)}`],
    ["Arrival airport", arrivalAirportLabel(draft)],
    ["Destination city", destinationLabel(draft)],
    ["Purpose", draft.reason],
    ["Arrival date", formatArrival(draft.arrivalDate)],
    ["Services requested", draft.services.length ? draft.services.join(", ") : "We will start with the essentials"],
  ];

  return (
    <div>
      <h1 id="onboarding-title" tabIndex={-1} className="step-title text-3xl font-semibold tracking-[-0.04em] text-balance outline-none sm:text-5xl">
        🎉 You&apos;re all set!
      </h1>
      <p className="mt-4 text-lg text-muted">We&apos;ve created your personalised UK Settlement Plan.</p>
      <dl className="mt-8 grid gap-4 rounded-[1.75rem] border border-border bg-card p-5 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
            <dd className="mt-1 font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {draft.flightNumber || draft.arrivalTime ? (
        <p className="mt-3 text-sm text-muted">
          {draft.flightNumber ? `Flight ${draft.flightNumber}` : "Flight number not added"}
          {draft.arrivalTime ? ` · ${draft.arrivalTime}` : ""}
        </p>
      ) : null}
      <h2 className="mt-8 text-xl font-semibold">Your first checklist</h2>
      <ul className="mt-4 grid gap-2">
        {checklist.map((item) => (
          <li key={item} className="flex items-center gap-3 rounded-2xl border border-border bg-background px-4 py-3">
            <Check className="h-4 w-4 text-accent" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">
        Saved on this device. <Link href="/create-account" className="font-semibold text-primary">Create an account</Link> to open it any time.
      </p>
    </div>
  );
}
