"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { faqs, helpCategories } from "@/content/site";

export function HelpExplorer() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = ["All", ...helpCategories];

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return faqs.filter((faq) => {
      const inCategory = category === "All" || faq.category === category;
      const inSearch =
        needle.length === 0 ||
        faq.question.toLowerCase().includes(needle) ||
        faq.answer.toLowerCase().includes(needle);
      return inCategory && inSearch;
    });
  }, [category, query]);

  return (
    <div>
      <label className="sr-only" htmlFor="help-search">
        Search help
      </label>
      <input
        id="help-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search, for example NI number or GP"
        className="min-h-12 w-full rounded-2xl border border-border bg-background px-4"
      />
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Help categories">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={category === item}
            onClick={() => setCategory(item)}
            className={`rounded-full px-3 py-2 text-sm font-medium ${category === item ? "bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="mt-8 rounded-[1.5rem] border border-dashed border-border p-10 text-center">
          <p className="font-semibold">Nothing matches yet.</p>
          <p className="mt-2 text-sm text-muted">Try “bank”, “visa”, or “emergency”, or email hello@settlingin.uk.</p>
        </div>
      ) : null}
      <div className="mt-10 flex flex-wrap gap-3">
        <Link href="/contact" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Contact support</Link>
        <Link href="/contact" className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">Report a problem</Link>
      </div>
      {visible.length === 0 ? null : (
        <div className="mt-8 grid gap-8">
          {categories
            .filter((item) => item !== "All")
            .map((item) => {
              const items = visible.filter((faq) => faq.category === item);
              if (items.length === 0) return null;
              return (
                <section key={item}>
                  <h2 className="text-2xl font-semibold">{item}</h2>
                  <ul className="mt-4 grid gap-3">
                    {items.map((faq) => (
                      <li key={faq.question}>
                        <details className="rounded-[1.25rem] border border-border bg-card px-5 py-4">
                          <summary className="cursor-pointer font-medium">{faq.question}</summary>
                          <p className="mt-3 text-sm leading-6 text-muted">{faq.answer}</p>
                        </details>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
        </div>
      )}
    </div>
  );
}
