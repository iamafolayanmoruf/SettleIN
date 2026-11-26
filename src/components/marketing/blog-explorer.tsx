"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { articles, categories } from "@/content/site";

const pageSize = 4;

export function BlogExplorer() {
  const featured = articles.find((article) => article.featured) ?? articles[0];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return articles.filter((article) => {
      const inCategory = category === "All" || article.category === category;
      const inSearch =
        needle.length === 0 ||
        article.title.toLowerCase().includes(needle) ||
        article.excerpt.toLowerCase().includes(needle);
      return inCategory && inSearch;
    });
  }, [category, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pages);
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div>
      <Link href={`/blog/${featured.slug}`} className="block rounded-[1.75rem] bg-ink p-8 text-white transition hover:-translate-y-1">
        <p className="text-sm font-semibold text-sky">Featured · {featured.category}</p>
        <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight md:text-4xl">{featured.title}</h2>
        <p className="mt-3 max-w-2xl text-slate-300">{featured.excerpt}</p>
      </Link>
      <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <label className="sr-only" htmlFor="blog-search">
          Search articles
        </label>
        <input
          id="blog-search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder="Search guides"
          className="min-h-12 w-full rounded-2xl border border-border bg-background px-4 md:max-w-sm"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Categories">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => {
                setCategory(item);
                setPage(1);
              }}
              className={`rounded-full px-3 py-2 text-sm font-medium ${category === item ? "bg-primary text-primary-foreground" : "bg-card"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? (
        <div className="mt-10 rounded-[1.5rem] border border-dashed border-border p-10 text-center">
          <p className="text-lg font-semibold">No guides match that search.</p>
          <p className="mt-2 text-sm text-muted">Try a city task, like banking, rent or NI number.</p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {visible.map((article) => (
            <li key={article.slug}>
              <Link href={`/blog/${article.slug}`} className="block h-full rounded-[1.5rem] border border-border bg-card p-6 transition hover:-translate-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  {article.category} · {article.read}
                </p>
                <h2 className="mt-3 text-xl font-semibold tracking-tight">{article.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted">{article.excerpt}</p>
                <p className="mt-4 text-xs text-muted">{article.date}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-8 flex items-center justify-between">
        <button
          type="button"
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40"
          disabled={safePage === 1}
          onClick={() => setPage((value) => Math.max(1, value - 1))}
        >
          Previous
        </button>
        <p className="text-sm text-muted">
          Page {safePage} of {pages}
        </p>
        <button
          type="button"
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-40"
          disabled={safePage === pages}
          onClick={() => setPage((value) => value + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
