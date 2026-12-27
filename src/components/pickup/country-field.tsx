"use client";

import { useId, useMemo, useState } from "react";
import { departureCountries } from "@/lib/pickup/countries";

const field = "min-h-12 w-full rounded-2xl border border-border bg-background px-4 text-base outline-none focus:border-primary";

export function CountryField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const options = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = needle ? departureCountries.filter((name) => name.toLowerCase().includes(needle)) : departureCountries;
    return matched.slice(0, needle ? 40 : 12);
  }, [query]);

  function choose(name: string) {
    onChange(name);
    setQuery(name);
    setOpen(false);
  }

  return (
    <div className="relative">
      <label className="grid gap-2 text-sm font-medium" htmlFor={listId}>
        Which country are you travelling from?
        <input
          id={listId}
          className={field}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${listId}-list`}
          required
          placeholder="Search countries"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            onChange("");
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            const exact = departureCountries.find((name) => name.toLowerCase() === query.trim().toLowerCase());
            if (exact) choose(exact);
            window.setTimeout(() => setOpen(false), 120);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActive((index) => Math.min(index + 1, options.length - 1));
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            }
            if (event.key === "Enter" && open && options[active]) {
              event.preventDefault();
              choose(options[active]);
            }
            if (event.key === "Escape") setOpen(false);
          }}
        />
      </label>
      {open && options.length > 0 ? (
        <ul id={`${listId}-list`} role="listbox" className="absolute z-20 mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-surface p-2 shadow-lg">
          {options.map((name, index) => (
            <li key={name} role="option" aria-selected={value === name}>
              <button
                type="button"
                className={`w-full rounded-xl px-3 py-2 text-left text-sm ${index === active ? "bg-card" : ""}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(name)}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
