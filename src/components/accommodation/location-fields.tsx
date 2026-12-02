"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FieldLabel, FieldMessage, textFieldClass } from "@/components/auth/fields";
import { tidyPostcode } from "@/lib/accommodation/schema";

type Place = { city: string; area: string; postcodeDistrict: string };

export function LocationFields({ value, errors, onChange, labels }: { value: Place; errors: Partial<Record<keyof Place, string>>; onChange: (next: Place) => void; labels?: { city?: string; area?: string; postcode?: string; postcodePlaceholder?: string } }) {
  return (
    <>
      <Lookup
        id="city"
        label={labels?.city ?? "Preferred city"}
        kind="cities"
        city={value.city}
        area=""
        value={value.city}
        placeholder="Search or type a city"
        emptyHint="Keep typing a city name."
        error={errors.city}
        onSelect={(city) => onChange(city.trim().toLowerCase() === value.city.trim().toLowerCase() ? { ...value, city } : { city, area: "", postcodeDistrict: "" })}
      />
      <Lookup
        id="area"
        label={labels?.area ?? "Preferred area"}
        kind="areas"
        city={value.city}
        area=""
        value={value.area}
        placeholder={value.city.trim().length >= 2 ? `Search or type an area in ${value.city.trim()}` : "Enter a city first"}
        emptyHint="Keep typing an area name."
        disabled={value.city.trim().length < 2}
        error={errors.area}
        onSelect={(area) => onChange(area.trim().toLowerCase() === value.area.trim().toLowerCase() ? { ...value, area } : { ...value, area, postcodeDistrict: "" })}
      />
      <Lookup
        id="postcodeDistrict"
        label={labels?.postcode ?? "Preferred postcode"}
        kind="postcodes"
        city={value.city}
        area={value.area}
        value={value.postcodeDistrict}
        placeholder={value.area.trim().length >= 2 ? (labels?.postcodePlaceholder ?? "Search or type a postcode, for example E14") : "Enter an area first"}
        emptyHint="Enter a postcode or district, such as E14 or M1 1AE."
        disabled={value.city.trim().length < 2 || value.area.trim().length < 2}
        error={errors.postcodeDistrict}
        onSelect={(postcodeDistrict) => onChange({ ...value, postcodeDistrict })}
      />
    </>
  );
}

function endpoint(kind: "cities" | "areas" | "postcodes", city: string, area: string, query: string) {
  if (kind === "cities") return `/api/locations/cities?q=${encodeURIComponent(query)}`;
  if (kind === "areas") return `/api/locations/areas?city=${encodeURIComponent(city)}&q=${encodeURIComponent(query)}`;
  return `/api/locations/postcodes?city=${encodeURIComponent(city)}&area=${encodeURIComponent(area)}&q=${encodeURIComponent(query)}`;
}

function tidyTyped(kind: "cities" | "areas" | "postcodes", value: string) {
  if (kind === "postcodes") return tidyPostcode(value);
  return value.trim().replace(/\s+/g, " ");
}

function canKeep(kind: "cities" | "areas" | "postcodes", value: string) {
  if (kind === "postcodes") return /^(?:[A-Z]{1,2}\d[A-Z\d]?|[A-Z]{1,2}\d[A-Z\d]? \d|[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2})$/.test(value);
  const limit = kind === "cities" ? 80 : 120;
  return value.length >= 2 && value.length <= limit;
}

function optionsFrom(kind: "cities" | "areas" | "postcodes", body: unknown) {
  const record = body as { cities?: string[]; areas?: string[]; postcodes?: string[] };
  if (kind === "cities") return record.cities ?? [];
  if (kind === "areas") return record.areas ?? [];
  return record.postcodes ?? [];
}

function Lookup({ id, label, kind, city, area, value, placeholder, emptyHint, disabled, error, onSelect }: {
  id: string;
  label: string;
  kind: "cities" | "areas" | "postcodes";
  city: string;
  area: string;
  value: string;
  placeholder: string;
  emptyHint: string;
  disabled?: boolean;
  error?: string;
  onSelect: (value: string) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<string[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const skipSync = useRef(false);

  useEffect(() => {
    if (skipSync.current) {
      skipSync.current = false;
      return;
    }
    setQuery(value);
  }, [value]);

  useEffect(() => {
    if (!open || disabled) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      const current = ++requestId.current;
      void fetch(endpoint(kind, city, area, query), { signal: controller.signal })
        .then(async (response) => (response.ok ? response.json() : {}))
        .then((body) => {
          if (current !== requestId.current) return;
          setOptions(optionsFrom(kind, body).slice(0, 20));
          setActive(0);
        })
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          if (current === requestId.current) setOptions([]);
        })
        .finally(() => {
          if (current === requestId.current) setLoading(false);
        });
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, disabled, query, kind, city, area]);

  const typed = tidyTyped(kind, query);
  const exact = options.find((item) => item.toLowerCase() === typed.toLowerCase());
  const custom = !exact && canKeep(kind, typed) ? typed : "";
  const choices = custom ? [custom, ...options] : options;

  function choose(next: string) {
    onSelect(next);
    setQuery(next);
    setOpen(false);
  }

  function acceptTyped() {
    if (exact) choose(exact);
    else if (custom) choose(custom);
    else if (!query.trim()) choose("");
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, Math.max(choices.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const match = choices[active];
      if (match) choose(match);
      else acceptTyped();
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const activeId = choices[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? activeId : undefined}
        aria-invalid={Boolean(error)}
        autoComplete="off"
        disabled={disabled}
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          acceptTyped();
          window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          skipSync.current = true;
          onSelect(event.target.value);
          setOpen(true);
        }}
        className={`${textFieldClass(error ? "error" : "idle")} min-h-12 disabled:cursor-not-allowed disabled:opacity-60`}
      />
      {open && !disabled ? (
        <ul id={listId} role="listbox" className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-surface p-2 shadow-[0_20px_50px_-30px_rgba(16,35,58,0.6)]">
          {loading ? <li className="px-3 py-3 text-sm text-muted">Searching…</li> : null}
          {!loading && choices.length === 0 ? <li className="px-3 py-3 text-sm text-muted">{emptyHint}</li> : null}
          {choices.map((item, index) => (
            <li key={item}>
              <button
                id={`${listId}-${index}`}
                type="button"
                role="option"
                aria-selected={index === active}
                className={`flex min-h-12 w-full items-center rounded-xl px-3 text-left text-sm font-medium ${index === active ? "bg-card" : "hover:bg-card"}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(item)}
              >
                {custom && index === 0 ? `Use “${item}”` : item}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <FieldMessage id={`${id}-message`} error={error} />
    </div>
  );
}
