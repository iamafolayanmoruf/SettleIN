"use client";

import { Check, Flag, Printer, Share2, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { categoryTitle } from "@/lib/knowledge/categories";
import type { Guide, GuideCard, GuideOffer } from "@/lib/knowledge/types";
import { GuideArt } from "./art";

type Saved = { bookmarks: string[]; completed: string[]; feedback: Record<string, "up" | "down"> };

function readSaved(): Saved {
  try {
    const parsed = JSON.parse(localStorage.getItem("settlingin-knowledge") || "") as Saved;
    return { bookmarks: parsed.bookmarks ?? [], completed: parsed.completed ?? [], feedback: parsed.feedback ?? {} };
  } catch {
    return { bookmarks: [], completed: [], feedback: {} };
  }
}

function writeSaved(next: Saved) {
  localStorage.setItem("settlingin-knowledge", JSON.stringify(next));
}

export function GuideReader({ guide, related }: { guide: Guide; related: Guide[] }) {
  const [saved, setSaved] = useState<Saved>({ bookmarks: [], completed: [], feedback: {} });
  const [progress, setProgress] = useState(0);
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState("");
  const [reported, setReported] = useState(false);
  const bookmarked = saved.bookmarks.includes(guide.slug);
  const completed = saved.completed.includes(guide.slug);

  useEffect(() => {
    setSaved(readSaved());
    void fetch("/api/knowledge/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guideSlug: guide.slug, event: "view" }) });
  }, [guide.slug]);

  useEffect(() => {
    function onScroll() {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(height > 0 ? Math.min(100, Math.round((window.scrollY / height) * 100)) : 0);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function update(next: Saved) {
    setSaved(next);
    writeSaved(next);
  }

  function toggle(list: "bookmarks" | "completed", event: "bookmark" | "complete") {
    const has = saved[list].includes(guide.slug);
    const next = { ...saved, [list]: has ? saved[list].filter((slug) => slug !== guide.slug) : [...saved[list], guide.slug] };
    update(next);
    if (!has) void fetch("/api/knowledge/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guideSlug: guide.slug, event }) });
  }

  function feedback(rating: "up" | "down") {
    update({ ...saved, feedback: { ...saved.feedback, [guide.slug]: rating } });
    void fetch("/api/knowledge/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guideSlug: guide.slug, event: rating === "up" ? "helpful" : "not_helpful" }) });
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: guide.title, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url).catch(() => undefined);
  }

  return (
    <article className="mx-auto max-w-6xl px-5 py-10 md:px-8">
      <div className="fixed inset-x-0 top-0 z-[60] h-1 bg-border" aria-hidden="true">
        <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-sm font-semibold text-primary">{categoryTitle(guide.category)}</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-[-0.045em] text-balance sm:text-5xl">{guide.title}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">{guide.excerpt}</p>
      <p className="mt-4 text-sm text-muted">{guide.minutes} min read · Updated {formatUpdated(guide.updated)} · {guide.author}</p>
      <div className="no-print mt-4 flex flex-wrap gap-2">
        <Action pressed={bookmarked} onClick={() => toggle("bookmarks", "bookmark")}>{bookmarked ? "Saved" : "Save for later"}</Action>
        <Action pressed={completed} onClick={() => toggle("completed", "complete")}>{completed ? "Completed" : "Mark completed"}</Action>
        <Action onClick={() => void share()}><Share2 className="h-4 w-4" aria-hidden="true" /> Share</Action>
        <Action onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" /> Print</Action>
      </div>
      <div className="mt-8">
        <GuideArt category={guide.category} title={guide.title} imageUrl={guide.imageUrl} />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="On this page" className="no-print h-fit lg:sticky lg:top-28">
          <p className="text-xs font-semibold tracking-wide text-muted uppercase">On this page</p>
          <ol className="mt-3 grid gap-2">
            {guide.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-sm font-semibold text-foreground hover:text-primary">{section.title}</a>
              </li>
            ))}
            <li><a href="#questions" className="text-sm font-semibold hover:text-primary">Questions</a></li>
            <li><a href="#services" className="text-sm font-semibold hover:text-primary">Related services</a></li>
          </ol>
        </nav>
        <div className="grid gap-10">
          {guide.sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-28">
              <h2 className="text-2xl font-semibold tracking-[-0.03em]">{section.title}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph} className="mt-4 max-w-2xl text-base leading-8">{paragraph}</p>)}
              {section.offers?.length ? (
                <ul className="mt-5 grid gap-4">
                  {section.offers.map((offer) => <OfferCard key={offer.name} offer={offer} />)}
                </ul>
              ) : null}
              {section.cards?.length ? (
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {section.cards.map((card) => <InfoCard key={card.name} card={card} />)}
                </ul>
              ) : null}
              {section.video && section.video.includes("youtube.com") ? (
                <div className="mt-4 aspect-video max-w-2xl overflow-hidden rounded-2xl">
                  <iframe className="h-full w-full" src={section.video.replace("watch?v=", "embed/").split("&")[0]} title={section.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
                </div>
              ) : null}
              {section.bullets?.length ? (
                <ul className="mt-4 grid max-w-2xl list-disc gap-2 pl-5 text-sm leading-6">
                  {section.bullets.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : null}
              {section.tip ? <p className="mt-4 max-w-2xl rounded-2xl bg-lavender px-4 py-3 text-sm leading-6"><span className="font-semibold">Tip. </span>{section.tip}</p> : null}
              {section.warning ? <p className="mt-4 max-w-2xl rounded-2xl border border-danger/30 bg-surface px-4 py-3 text-sm leading-6"><span className="font-semibold">Before you act. </span>{section.warning}</p> : null}
              {section.links?.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {section.links.map((item) =>
                    item.href.startsWith("http") ? (
                      <a key={item.href} href={item.href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{item.label}</a>
                    ) : (
                      <Link key={item.href} href={item.href} className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">{item.label}</Link>
                    ),
                  )}
                </div>
              ) : null}
              {section.checklist?.length ? (
                <ul className="mt-4 grid max-w-2xl gap-2">
                  {section.checklist.map((item) => (
                    <li key={item} className="flex gap-2 text-sm leading-6"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

          <section id="questions" className="scroll-mt-28">
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">Questions</h2>
            <div className="mt-4 grid gap-2">
              {guide.faqs.map((faq) => (
                <details key={faq.question} className="rounded-2xl border border-border bg-surface px-4 py-3">
                  <summary className="cursor-pointer font-semibold">{faq.question}</summary>
                  <p className="mt-2 text-sm leading-6 text-muted">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="no-print rounded-[1.5rem] border border-border bg-surface p-5">
            <h2 className="text-lg font-semibold">Was this guide helpful?</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Action pressed={saved.feedback[guide.slug] === "up"} onClick={() => feedback("up")}><ThumbsUp className="h-4 w-4" aria-hidden="true" /> Helpful</Action>
              <Action pressed={saved.feedback[guide.slug] === "down"} onClick={() => feedback("down")}><ThumbsDown className="h-4 w-4" aria-hidden="true" /> Not helpful</Action>
              <Action onClick={() => setReportOpen((value) => !value)}><Flag className="h-4 w-4" aria-hidden="true" /> Report outdated</Action>
            </div>
            {reportOpen ? (
              <form
                className="mt-4 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void fetch("/api/knowledge/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guideSlug: guide.slug, event: "report", detail: report }) });
                  setReported(true);
                  setReport("");
                }}
              >
                <label className="grid gap-1 text-sm font-semibold">What looks out of date?
                  <textarea value={report} onChange={(event) => setReport(event.target.value)} required className="min-h-24 rounded-2xl border border-border bg-background px-3 py-2 font-normal" />
                </label>
                <button type="submit" className="min-h-11 w-fit rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Send report</button>
                {reported ? <p className="text-sm text-muted">Thank you. The desk will review it.</p> : null}
              </form>
            ) : null}
            <Link href={`/dashboard/assistant?q=${encodeURIComponent(`I was reading “${guide.title}”. Can you explain the next step?`)}`} className="mt-4 inline-flex text-sm font-semibold text-primary">
              Ask SettlingAI a follow-up
            </Link>
          </section>
        </div>
      </div>

      {related.length ? (
        <section className="mt-14">
          <h2 className="text-2xl font-semibold tracking-[-0.03em]">Related guides</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/knowledge/${item.slug}`} className="block h-full rounded-[1.35rem] border border-border bg-surface p-4">
                  <p className="text-xs font-semibold text-primary uppercase">{categoryTitle(item.category)}</p>
                  <p className="mt-2 font-semibold">{item.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section id="services" className="no-print mt-14 scroll-mt-28">
        <h2 className="text-2xl font-semibold tracking-[-0.03em]">Do this next</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-3">
          {guide.services.map((service) => (
            <li key={service.href + service.title}>
              <Link href={service.href} className="block h-full rounded-[1.35rem] bg-lavender p-5" {...(service.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                <p className="font-semibold">{service.title}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{service.body}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="no-print mt-14 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h2 className="text-3xl font-semibold tracking-[-0.04em]">{guide.closing?.title ?? "Still need help?"}</h2>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">{guide.closing?.body ?? "If you need personalised assistance, our team is here to help. SettlingIN does not replace a lawyer, a doctor, a bank, or a government decision."}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {(guide.closing?.actions ?? [
            { href: "/contact", label: "Contact SettlingIN Support" },
            { href: "/dashboard/assistant", label: "Chat with SettlingAI" },
            { href: "/assistance", label: "Book a Personal Assistant" },
            { href: "/contact", label: "Request a Callback" },
          ]).map((action, index) => (
            <Link key={action.label} href={action.href} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${index === 0 ? "bg-primary text-primary-foreground" : "border border-border"}`}>{action.label}</Link>
          ))}
        </div>
      </section>
    </article>
  );
}

function OfferCard({ offer }: { offer: GuideOffer }) {
  return (
    <li className="rounded-[1.5rem] border border-border bg-surface p-5 shadow-[0_16px_40px_-34px_rgba(16,35,58,0.45)] transition duration-200 hover:-translate-y-0.5">
      <p className="text-xs font-semibold tracking-wide text-primary uppercase">Featured</p>
      <h3 className="mt-2 text-2xl font-semibold tracking-tight">{offer.name}</h3>
      <p className="mt-3 text-sm leading-6">{offer.summary}</p>
      <ul className="mt-4 grid gap-2">
        {offer.points.map((point) => (
          <li key={point} className="flex gap-2 text-sm leading-6"><Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />{point}</li>
        ))}
      </ul>
      <a href={offer.href} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{offer.label}</a>
      <p className="mt-3 text-xs leading-5 text-muted">{offer.note}</p>
    </li>
  );
}

function InfoCard({ card }: { card: GuideCard }) {
  return (
    <li className="flex h-full flex-col rounded-[1.35rem] border border-border bg-surface p-4 transition duration-200 hover:-translate-y-0.5">
      <h3 className="text-lg font-semibold">{card.name}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{card.overview}</p>
      <ul className="mt-3 grid flex-1 gap-1">
        {card.points.map((point) => <li key={point} className="text-sm leading-6">· {point}</li>)}
      </ul>
      <a href={card.href} target="_blank" rel="noreferrer" className="mt-4 text-sm font-semibold text-primary">Official website</a>
    </li>
  );
}

function Action({ children, onClick, pressed }: { children: React.ReactNode; onClick: () => void; pressed?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed}       className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${pressed ? "border-primary bg-lavender text-primary" : "border-border bg-surface"}`}>
      {children}
    </button>
  );
}

function formatUpdated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}
