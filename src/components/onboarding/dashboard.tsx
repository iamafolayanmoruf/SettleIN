"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import {
  arrivalAirportLabel,
  buildChecklist,
  clearDraft,
  countryName,
  destinationLabel,
  flagEmoji,
  formatArrival,
  loadDraft,
  type OnboardingDraft,
} from "@/content/onboarding";

export function DashboardView() {
  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDraft(loadDraft());
    setReady(true);
  }, []);

  if (!ready) {
    return <div className="mx-auto mt-24 h-48 max-w-3xl animate-pulse rounded-[1.75rem] bg-card" />;
  }

  if (!draft || (!draft.completed && draft.step === 0 && !draft.countryCode)) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-5 py-8">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 flex-col justify-center py-16">
          <h1 className="text-4xl font-semibold tracking-tight">Your plan is not here yet.</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            Answer a few questions and SettlingIN will keep a personalised checklist on this device.
          </p>
          <div className="mt-8">
            <ButtonLink href="/get-started">Get Started</ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  const city = destinationLabel(draft) || "the UK";
  const checklist = buildChecklist(draft);
  const next = checklist[0];

  return (
    <div className="mx-auto min-h-dvh max-w-3xl px-5 py-8">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <p className="mt-12 text-sm font-semibold text-primary">Your dashboard</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl">
        {city} is ready when you are.
      </h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        This plan stays on this device. It is the path we built from the answers you gave.
      </p>
      {next ? (
        <div className="mt-8 rounded-[1.75rem] bg-primary px-6 py-5 text-primary-foreground">
          <p className="text-sm font-medium text-primary-foreground/80">Next up</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{next}</p>
        </div>
      ) : null}
      <dl className="mt-8 grid gap-4 rounded-[1.75rem] border border-border bg-card p-5 sm:grid-cols-2">
        <Item label="Country" value={`${flagEmoji(draft.countryCode)} ${countryName(draft.countryCode)}`} />
        <Item label="Arrival airport" value={arrivalAirportLabel(draft)} />
        <Item label="Destination" value={city} />
        <Item label="Purpose" value={draft.reason} />
        <Item label="Arrival" value={formatArrival(draft.arrivalDate)} />
        <Item label="Staying" value={draft.accommodation} />
        {draft.pickup === "yes" ? (
          <Item
            label="Airport pickup"
            value={`${draft.passengers} passengers · ${draft.luggage} bags · ${draft.vehicle || "Vehicle to confirm"}`}
          />
        ) : null}
      </dl>
      <h2 className="mt-10 text-2xl font-semibold">Checklist</h2>
      <ul className="mt-4 grid gap-2">
        {checklist.map((item) => (
          <li key={item} className="flex items-center gap-3 rounded-2xl border border-border px-4 py-3">
            <Check className="h-4 w-4 text-accent" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
        <Link className="font-semibold text-primary" href="/get-started">
          Edit your plan
        </Link>
        <button
          type="button"
          className="font-semibold text-primary"
          onClick={() => {
            clearDraft();
            setDraft(null);
          }}
        >
          Start again
        </button>
      </p>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
