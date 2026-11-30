"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Option = { value: string; label: string; hint?: string };

export function SearchSelect({
  label,
  placeholder,
  options,
  value,
  onChange,
  error,
  featured = [],
}: {
  label: string;
  placeholder: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  featured?: string[];
}) {
  const id = useId();
  const listId = `${id}-list`;
  const errorId = `${id}-error`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      if (featured.length === 0) return options;
      const pinned = featured
        .map((item) => options.find((option) => option.value === item))
        .filter((option): option is Option => Boolean(option));
      const rest = options.filter((option) => !featured.includes(option.value));
      return [...pinned, ...rest];
    }
    return options.filter((option) => `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(needle));
  }, [featured, options, query]);

  const closedValue = selected ? `${selected.hint ? `${selected.hint} ` : ""}${selected.label}` : "";
  const pinnedCount = query.trim() ? 0 : featured.filter((item) => options.some((option) => option.value === item)).length;

  useEffect(() => {
    setActive(0);
  }, [query, open]);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  function choose(next: string) {
    onChange(next);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
        className={cn(
          "mt-2 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none",
          error ? "border-danger" : "border-border",
        )}
        placeholder={placeholder}
        value={open ? query : closedValue}
        onFocus={() => {
          setOpen(true);
          setQuery("");
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            const option = filtered[active];
            if (option) choose(option.value);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="mt-2 max-h-64 w-full overflow-auto rounded-2xl border border-border bg-background p-1 shadow-[0_24px_50px_-28px_rgba(15,23,42,0.35)]"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted">No matches. Try another name.</li>
          ) : (
            filtered.map((option, index) => (
              <li key={option.value} role="presentation">
                {pinnedCount > 0 && index === 0 ? (
                  <p className="px-3 pt-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">Common choices</p>
                ) : null}
                {pinnedCount > 0 && index === pinnedCount ? (
                  <p className="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">All countries</p>
                ) : null}
                <button
                  id={`${id}-opt-${index}`}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm",
                    index === active ? "bg-card" : "",
                    option.value === value ? "font-semibold text-primary" : "",
                  )}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => choose(option.value)}
                >
                  <span className="text-lg leading-none" aria-hidden="true">
                    {option.hint}
                  </span>
                  {option.label}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
