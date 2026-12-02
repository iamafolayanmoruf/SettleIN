"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FieldLabel, FieldMessage, textFieldClass } from "@/components/auth/fields";

type Place = { city: string; area: string; postcodeDistrict: string };

export function LocationFields({ value, errors, onChange }: { value: Place; errors: Partial<Record<keyof Place, string>>; onChange: (next: Place) => void }) {
  return (
    <>
      <Lookup
        id="city"
        label="Preferred city"
        kind="cities"
        city={value.city}
        area=""
        value={value.city}
        placeholder="Search cities, for example London"
        error={errors.city}
        onSelect={(city) => onChange({ city, area: "", postcodeDistrict: "" })}
      />
      <Lookup
        id="area"
        label="Preferred area"
        kind="areas"
        city={value.city}
        area=""
        value={value.area}
        placeholder={value.city ? `Search areas in ${value.city}` : "Choose a city first"}
        disabled={!value.city}
        error={errors.area}
        onSelect={(area) => onChange({ ...value, area, postcodeDistrict: "" })}
      />
      <Lookup
        id="postcodeDistrict"
        label="Preferred postcode district"
        kind="postcodes"
        city={value.city}
        area={value.area}
        value={value.postcodeDistrict}
        placeholder={value.area ? "Search districts, for example E14" : "Choose an area first"}
        disabled={!value.city || !value.area}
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

function optionsFrom(kind: "cities" | "areas" | "postcodes", body: unknown) {
  const record = body as { cities?: string[]; areas?: string[]; postcodes?: string[] };
  if (kind === "cities") return record.cities ?? [];
  if (kind === "areas") return record.areas ?? [];
  return record.postcodes ?? [];
}

function Lookup({ id, label, kind, city, area, value, placeholder, disabled, error, onSelect }: {
  id: string;
  label: string;
  kind: "cities" | "areas" | "postcodes";
  city: string;
  area: string;
  value: string;
  placeholder: string;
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

  function choose(next: string) {
    onSelect(next);
    setQuery(next);
    setOpen(false);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, Math.max(options.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const match = options[active] ?? options.find((item) => item.toLowerCase() === query.trim().toLowerCase());
      if (match) choose(match);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  const activeId = options[active] ? `${listId}-${active}` : undefined;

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
          const exact = options.find((item) => item.toLowerCase() === query.trim().toLowerCase());
          if (exact) choose(exact);
          else if (query.trim().toLowerCase() !== value.toLowerCase()) choose("");
          window.setTimeout(() => setOpen(false), 120);
        }}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          setQuery(event.target.value);
          if (value) {
            skipSync.current = true;
            onSelect("");
          }
          setOpen(true);
        }}
        className={`${textFieldClass(error ? "error" : "idle")} min-h-12 disabled:cursor-not-allowed disabled:opacity-60`}
      />
      {open && !disabled ? (
        <ul id={listId} role="listbox" className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-surface p-2 shadow-[0_20px_50px_-30px_rgba(16,35,58,0.6)]">
          {loading ? <li className="px-3 py-3 text-sm text-muted">Searching…</li> : null}
          {!loading && options.length === 0 ? <li className="px-3 py-3 text-sm text-muted">No matches. Keep typing a place name.</li> : null}
          {options.map((item, index) => (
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
