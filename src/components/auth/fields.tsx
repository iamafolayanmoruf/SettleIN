"use client";

import { Check, ChevronDown, Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { countries, countryFromTypedNumber, findCountry, flagEmoji } from "@/lib/auth/countries";
import { passwordStrength } from "@/lib/auth/schema";
import { cn } from "@/lib/utils";

const inputClass =
  "min-h-14 w-full rounded-2xl border bg-surface px-4 text-base text-foreground outline-none transition placeholder:text-muted/70";

export function textFieldClass(state: "idle" | "error" | "success") {
  return cn(
    inputClass,
    state === "error" && "border-danger",
    state === "success" && "border-success",
    state === "idle" && "border-border focus:border-primary",
  );
}

export function FieldLabel({ htmlFor, children, optional }: { htmlFor: string; children: React.ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-center justify-between text-sm font-semibold">
      {children}
      {optional ? <span className="font-medium text-muted">Optional</span> : null}
    </label>
  );
}

export function FieldMessage({ id, error, success }: { id: string; error?: string; success?: string }) {
  return (
    <div className="mt-2 min-h-5 text-sm">
      {error ? (
        <p id={id} className="text-danger">
          {error}
        </p>
      ) : success ? (
        <p id={id} className="inline-flex items-center gap-1 text-success">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          {success}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({
  id,
  label,
  autoComplete,
  value,
  error,
  success,
  describedBy,
  onChange,
  onBlur,
  showStrength,
}: {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  error?: string;
  success?: string;
  describedBy?: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  showStrength?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const strength = passwordStrength(value);
  const messageId = `${id}-message`;
  const state = error ? "error" : success ? "success" : "idle";
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={cn(error || success ? messageId : "", describedBy)}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          className={cn(textFieldClass(state), "pr-14")}
        />
        <button
          type="button"
          className="absolute top-1/2 right-3 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-muted"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showStrength && value ? (
        <div className="mt-3" aria-live="polite">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={cn(
                  "h-1.5 rounded-full",
                  strength.score >= step
                    ? strength.score <= 1
                      ? "bg-danger"
                      : strength.score === 2
                        ? "bg-warning"
                        : "bg-success"
                    : "bg-border",
                )}
              />
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">
            Password strength: <span className="font-semibold text-foreground">{strength.label}</span>
          </p>
        </div>
      ) : null}
      <FieldMessage id={messageId} error={error} success={success} />
    </div>
  );
}

export function PhoneField({
  countryIso,
  phone,
  error,
  success,
  onCountry,
  onPhone,
  onBlur,
}: {
  countryIso: string;
  phone: string;
  error?: string;
  success?: string;
  onCountry: (iso: string) => void;
  onPhone: (value: string) => void;
  onBlur: () => void;
}) {
  const id = useId();
  const listId = `${id}-countries`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const country = findCountry(countryIso);
  const messageId = `${id}-message`;
  const filtered = countries
    .filter((item) => {
      const needle = query.trim().toLowerCase();
      if (!needle) return true;
      return `${item.name} ${item.dial} ${item.iso}`.toLowerCase().includes(needle);
    })
    .slice()
    .sort((left, right) => left.name.localeCompare(right.name));
  const state = error ? "error" : success ? "success" : "idle";

  return (
    <div>
      <FieldLabel htmlFor={`${id}-phone`}>Phone number</FieldLabel>
      <div className={cn("flex overflow-hidden rounded-2xl border bg-surface", state === "error" && "border-danger", state === "success" && "border-success", state === "idle" && "border-border focus-within:border-primary")}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((current) => !current)}
          className="inline-flex min-h-14 shrink-0 items-center gap-2 border-r border-border px-3 text-sm font-semibold"
        >
          <span aria-hidden="true">{flagEmoji(country.iso)}</span>
          {country.dial}
          <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
        </button>
        <input
          id={`${id}-phone`}
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="Phone number"
          value={phone}
          aria-invalid={Boolean(error)}
          aria-describedby={error || success ? messageId : undefined}
          onChange={(event) => {
            const typed = countryFromTypedNumber(event.target.value, countryIso);
            if (typed) {
              onCountry(typed.iso);
              onPhone(typed.national);
              return;
            }
            onPhone(event.target.value.replace(/^\s+/, ""));
          }}
          onBlur={onBlur}
          className="min-h-14 w-full bg-transparent px-4 text-base outline-none"
        />
      </div>
      {open ? (
        <div className="relative z-30">
          <div className="mt-2 w-full rounded-2xl border border-border bg-surface p-2 shadow-[0_20px_50px_-28px_rgba(16,35,58,0.45)]">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search country"
              aria-label="Search country"
              className="min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none"
            />
            <ul id={listId} role="listbox" className="mt-2 max-h-56 overflow-auto">
              {filtered.map((item) => (
                <li key={item.iso}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={item.iso === countryIso}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-card"
                    onClick={() => {
                      onCountry(item.iso);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    <span>
                      {flagEmoji(item.iso)} {item.name}
                    </span>
                    <span className="text-muted">{item.dial}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <FieldMessage id={messageId} error={error} success={success} />
    </div>
  );
}
