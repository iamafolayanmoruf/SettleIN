"use client";

import { Bot, LifeBuoy, Search, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { categories, categoryTitle } from "@/lib/knowledge/categories";
import { searchGuides } from "@/lib/knowledge/search";
import type { Audience, Guide } from "@/lib/knowledge/types";
import { GuideArt } from "./art";

const audienceLabel: Record<Audience, string> = {
  everyone: "Everyone",
  student: "Students",
  worker: "Skilled workers",
  family: "Families",
  tourist: "Visitors",
};

function readAudience(): Audience {
  try {
    const draft = JSON.parse(localStorage.getItem("settlein-onboarding-v1") || "") as { reason?: string };
    if (draft.reason === "Student" || draft.reason === "Graduate Visa") return "student";
    if (draft.reason === "Joining Family") return "family";
    if (draft.reason === "Tourist") return "tourist";
    if (draft.reason) return "worker";
  } catch {
    /* A visitor with no plan still sees the full centre. */
  }
  return "everyone";
}

export function KnowledgeHome({ guides, initialQuery = "", initialCategory = "", embedded = false }: { guides: Guide[]; initialQuery?: string; initialCategory?: string; embedded?: boolean }) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [audience, setAudience] = useState<Audience>("everyone");

  useEffect(() => {
    setAudience(readAudience());
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 3) return;
    const handle = window.setTimeout(() => {
      void fetch("/api/knowledge/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event: "search", detail: term }),
      });
    }, 800);
    return () => window.clearTimeout(handle);
  }, [query]);

  const results = useMemo(() => {
    const pool = category ? guides.filter((guide) => guide.category === category) : guides;
    return query.trim() ? searchGuides(pool, query) : pool;
  }, [guides, query, category]);

  const featured = guides.filter((guide) => guide.featured).slice(0, 3);
  const recent = [...guides].sort((a, b) => (a.updated < b.updated ? 1 : -1)).slice(0, 4);
  const popular = guides.filter((guide) => guide.popular).slice(0, 4);
  const recommended = guides.filter((guide) => audience === "everyone" ? guide.popular : guide.audiences.includes(audience)).slice(0, 4);
  const filtering = Boolean(query.trim() || category);

  return (
    <div className={embedded ? "grid gap-12" : "mx-auto grid max-w-6xl gap-12 px-5 py-12 md:px-8"}>
      <header className="grid gap-6">
        {embedded ? null : (
          <>
            <p className="text-sm font-semibold text-primary">Knowledge Centre</p>
            <h1 className="max-w-3xl text-4xl font-semibold tracking-[-0.045em] text-balance sm:text-5xl">Everything you need to settle in the UK, in one place.</h1>
          </>
        )}
        <label className="relative block">
          <span className="sr-only">Search the Knowledge Centre</span>
          <Search className="pointer-events-none absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search anything about settling in the UK..."
            className="min-h-16 w-full rounded-[1.5rem] border border-border bg-surface pr-5 pl-14 text-base shadow-[0_16px_40px_-32px_rgba(16,35,58,0.45)]"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Quick href="/dashboard/assistant" icon={Sparkles} label="Ask SettlingAI" />
          <Quick href="/contact" icon={LifeBuoy} label="Contact Support" />
          <Quick href="/services#assistants" icon={UserRound} label="Book Personal Assistance" />
        </div>
      </header>

      {filtering ? (
        <section aria-live="polite">
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">{results.length} {results.length === 1 ? "guide" : "guides"}{category ? ` in ${categoryTitle(category as Guide["category"])}` : ""}</h2>
          <GuideGrid guides={results} empty="Nothing in the centre matches that yet. Try a city task, such as GP, bank, or deposit." />
        </section>
      ) : null}

      <section>
        <h2 className="text-sm font-semibold tracking-wide text-muted uppercase">Categories</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((item) => {
            const count = guides.filter((guide) => guide.category === item.id).length;
            const active = category === item.id;
            return (
              <li key={item.id}>
                <button type="button" onClick={() => setCategory(active ? "" : item.id)} aria-pressed={active} className={`h-full w-full rounded-[1.35rem] border px-4 py-4 text-left ${active ? "border-primary bg-lavender" : "border-border bg-surface hover:bg-card"}`}>
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{item.description}</p>
                  <p className="mt-3 text-xs font-semibold text-primary">{count} {count === 1 ? "guide" : "guides"}</p>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {filtering ? null : (
        <>
          <Shelf title="Featured guides" guides={featured} />
          <Shelf title={audience === "everyone" ? "Recommended to start" : `Recommended for ${audienceLabel[audience].toLowerCase()}`} guides={recommended} />
          <Shelf title="Recently updated" guides={recent} />
          <Shelf title="Most popular" guides={popular} />
        </>
      )}
    </div>
  );
}

function Quick({ href, icon: Icon, label }: { href: string; icon: typeof Bot; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold">
      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
      {label}
    </Link>
  );
}

function Shelf({ title, guides }: { title: string; guides: Guide[] }) {
  if (guides.length === 0) return null;
  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">{title}</h2>
      <GuideGrid guides={guides} />
    </section>
  );
}

function GuideGrid({ guides, empty }: { guides: Guide[]; empty?: string }) {
  if (guides.length === 0) return <p className="mt-4 text-sm leading-6 text-muted">{empty}</p>;
  return (
    <ul className="mt-4 grid gap-4 md:grid-cols-2">
      {guides.map((guide) => (
        <li key={guide.slug}>
          <Link href={`/knowledge/${guide.slug}`} className="grid h-full gap-4 rounded-[1.5rem] border border-border bg-surface p-4 transition hover:-translate-y-0.5">
            <GuideArt category={guide.category} title={guide.title} imageUrl={guide.imageUrl} />
            <div>
              <p className="text-xs font-semibold tracking-wide text-primary uppercase">{categoryTitle(guide.category)}</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">{guide.title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{guide.excerpt}</p>
              <p className="mt-3 text-xs text-muted">{guide.minutes} min read · Updated {formatUpdated(guide.updated)}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function formatUpdated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(date);
}
