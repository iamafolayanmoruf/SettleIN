"use client";

import { useEffect, useState } from "react";
import { categories } from "@/lib/knowledge/categories";
import { audiences, type Audience, type Guide, type GuideSection } from "@/lib/knowledge/types";
import { Button } from "@/components/ui/button";

const field = "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm";

const emptySection = (): GuideSection => ({ id: `section-${Date.now()}`, title: "New section", paragraphs: ["Write the paragraph here."] });

const blank = (): Guide => ({
  slug: "",
  title: "",
  excerpt: "",
  category: "getting-started",
  audiences: ["everyone"],
  minutes: 4,
  updated: new Date().toISOString().slice(0, 10),
  author: "SettlingIN Team",
  featured: false,
  popular: false,
  published: false,
  keywords: [],
  imageUrl: "",
  sections: [emptySection()],
  faqs: [{ question: "", answer: "" }],
  services: [{ href: "/contact", title: "Contact Support", body: "Talk to the team." }],
});

type Analytics = { guides: { slug: string; views: number; helpful: number; notHelpful: number; bookmarks: number }[]; searches: { term: string; count: number }[] };

export function KnowledgeDesk() {
  const [notice, setNotice] = useState("");
  const [guides, setGuides] = useState<Guide[]>([]);
  const [analytics, setAnalytics] = useState<Analytics>({ guides: [], searches: [] });
  const [draft, setDraft] = useState<Guide>(blank());
  const [pending, setPending] = useState(false);

  async function load() {
    const response = await fetch("/api/knowledge/admin");
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || "The desk is locked.");
    setGuides(body.guides);
    setAnalytics(body.analytics);
  }

  useEffect(() => {
    void load().catch((error: Error) => setNotice(error.message));
  }, []);

  async function importGuide(file?: File) {
    if (!file) return;
    setNotice("");
    const form = new FormData();
    form.set("file", file);
    const response = await fetch("/api/knowledge/admin/import", { method: "POST", body: form });
    const body = await response.json().catch(() => null) as { message?: string; text?: string; title?: string } | null;
    if (!response.ok || !body?.text) {
      setNotice(body?.message || "The file could not be imported.");
      return;
    }
    const title = (body.title || "Imported guide").slice(0, 140);
    setDraft({
      ...blank(),
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 80) || "imported-guide",
      excerpt: body.text.slice(0, 220),
      sections: [{ id: "imported", title: "Imported guidance", paragraphs: body.text.match(/[\s\S]{1,1100}/g)?.slice(0, 6) ?? [body.text.slice(0, 1100)] }],
    });
    setNotice("Imported. Check the text, then save or publish the guide.");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setNotice("");
    const response = await fetch("/api/knowledge/admin", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...draft,
        keywords: draft.keywords.map((item) => item.trim()).filter(Boolean),
        faqs: draft.faqs.filter((faq) => faq.question.trim() && faq.answer.trim()),
        updated: new Date().toISOString().slice(0, 10),
      }),
    });
    const body = await response.json();
    setPending(false);
    if (!response.ok) {
      setNotice(body.message || "The guide could not be saved.");
      return;
    }
    setNotice(draft.published ? "Published." : "Saved as a draft.");
    await load();
  }

  function onImage(file: File | undefined) {
    if (!file) return;
    if (file.size > 180_000) {
      setNotice("Use an image under 180KB, or paste a link instead.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setDraft((current) => ({ ...current, imageUrl: String(reader.result || "") }));
    reader.readAsDataURL(file);
  }

  async function removeGuide() {
    if (!draft.slug || !window.confirm("Archive this guide so it leaves the public site?")) return;
    const response = await fetch("/api/knowledge/admin", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug: draft.slug }) });
    const body = await response.json();
    setNotice(body.message || (response.ok ? "Archived." : "The guide could not be archived."));
    if (response.ok) {
      setDraft(blank());
      await load();
    }
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 md:grid-cols-[16rem_minmax(0,1fr)] md:px-8">
      <aside className="grid content-start gap-2">
        <button type="button" onClick={() => setDraft(blank())} className="min-h-11 rounded-2xl bg-primary px-3 text-sm font-semibold text-primary-foreground">New guide</button>
        {guides.map((guide) => (
          <button key={guide.slug} type="button" onClick={() => setDraft(guide)} className={`min-h-11 truncate rounded-2xl px-3 text-left text-sm font-semibold ${draft.slug === guide.slug ? "bg-lavender text-primary" : "hover:bg-card"}`}>
            {guide.archived ? "Archived · " : guide.published ? "" : "Draft · "}{guide.pinned ? "Pinned · " : ""}{guide.title || guide.slug}
          </button>
        ))}
        <div className="mt-6 rounded-2xl border border-border p-3 text-sm">
          <p className="font-semibold">Searches</p>
          <ul className="mt-2 grid gap-1 text-muted">
            {analytics.searches.length === 0 ? <li>No searches yet.</li> : analytics.searches.map((item) => <li key={item.term}>{item.term} · {item.count}</li>)}
          </ul>
          <p className="mt-4 font-semibold">Reads</p>
          <ul className="mt-2 grid gap-1 text-muted">
            {analytics.guides.slice(0, 8).map((item) => <li key={item.slug}>{item.slug}: {item.views} views, {item.helpful} helpful, {item.bookmarks} saved</li>)}
          </ul>
        </div>
      </aside>
      <form onSubmit={save} className="grid gap-4">
        <h1 className="text-3xl font-semibold tracking-[-0.04em]">{draft.title || "New guide"}</h1>
        <label className="grid gap-1 text-sm font-semibold">Import a PDF, text, or Markdown guide
          <input type="file" accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown" onChange={(event) => void importGuide(event.target.files?.[0])} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Address
          <input className={field} value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value })} placeholder="renting-a-home" required pattern="[a-z0-9-]{3,80}" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Title
          <input className={field} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Summary
          <textarea className={`${field} min-h-20 py-2`} value={draft.excerpt} onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })} required />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold">Category
            <select className={field} value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as Guide["category"] })}>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">Minutes
            <input className={field} type="number" min={1} max={40} value={draft.minutes} onChange={(event) => setDraft({ ...draft, minutes: Number(event.target.value) })} />
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">Who it is for</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {audiences.map((audience) => (
              <label key={audience} className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.audiences.includes(audience)} onChange={() => setDraft({ ...draft, audiences: toggleAudience(draft.audiences, audience) })} />
                {audience}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-4 text-sm font-semibold">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} /> Published</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.featured} onChange={(event) => setDraft({ ...draft, featured: event.target.checked })} /> Featured</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(draft.pinned)} onChange={(event) => setDraft({ ...draft, pinned: event.target.checked })} /> Pinned</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={Boolean(draft.archived)} onChange={(event) => setDraft({ ...draft, archived: event.target.checked })} /> Archived</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.popular} onChange={(event) => setDraft({ ...draft, popular: event.target.checked })} /> Popular</label>
        </div>
        <label className="grid gap-1 text-sm font-semibold">SEO title
          <input className={field} value={draft.seoTitle ?? ""} onChange={(event) => setDraft({ ...draft, seoTitle: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">SEO description
          <textarea className={`${field} min-h-20 py-2`} value={draft.seoDescription ?? ""} onChange={(event) => setDraft({ ...draft, seoDescription: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Publish at
          <input className={field} type="datetime-local" value={draft.publishAt ?? ""} onChange={(event) => setDraft({ ...draft, publishAt: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Keywords, separated by commas
          <input className={field} value={draft.keywords.join(", ")} onChange={(event) => setDraft({ ...draft, keywords: event.target.value.split(",") })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">Image link, or a small upload
          <input className={field} value={draft.imageUrl.startsWith("data:") ? "" : draft.imageUrl} onChange={(event) => setDraft({ ...draft, imageUrl: event.target.value })} placeholder="https://" />
          <input type="file" accept="image/*" onChange={(event) => onImage(event.target.files?.[0])} />
        </label>
        {draft.sections.map((section, index) => (
          <fieldset key={section.id} className="grid gap-2 rounded-2xl border border-border p-4">
            <legend className="px-1 text-sm font-semibold">Section {index + 1}</legend>
            <input className={field} value={section.title} onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, title: event.target.value, id: slugify(event.target.value) || section.id }) })} />
            <textarea className={`${field} min-h-28 py-2`} value={section.paragraphs.join("\n\n")} onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, paragraphs: event.target.value.split(/\n\n+/).filter(Boolean) }) })} />
            <input className={field} value={section.video ?? ""} placeholder="YouTube link, optional" onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, video: event.target.value }) })} />
            <textarea className={`${field} min-h-20 py-2`} value={(section.bullets ?? []).join("\n")} placeholder="Bullet list, one line each" onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, bullets: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) }) })} />
            <input className={field} value={section.tip ?? ""} placeholder="Callout, optional" onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, tip: event.target.value }) })} />
            <input className={field} value={section.warning ?? ""} placeholder="Warning, optional" onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, warning: event.target.value }) })} />
            <textarea className={`${field} min-h-20 py-2`} value={(section.checklist ?? []).join("\n")} placeholder="Checklist, one line each" onChange={(event) => setDraft({ ...draft, sections: replaceSection(draft.sections, index, { ...section, checklist: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) }) })} />
          </fieldset>
        ))}
        <button type="button" className="text-sm font-semibold text-primary" onClick={() => setDraft({ ...draft, sections: [...draft.sections, emptySection()] })}>Add section</button>
        {draft.faqs.map((faq, index) => (
          <div key={`${faq.question}-${index}`} className="grid gap-2">
            <input className={field} value={faq.question} placeholder="Question" onChange={(event) => setDraft({ ...draft, faqs: draft.faqs.map((item, itemIndex) => itemIndex === index ? { ...item, question: event.target.value } : item) })} />
            <textarea className={`${field} min-h-20 py-2`} value={faq.answer} placeholder="Answer" onChange={(event) => setDraft({ ...draft, faqs: draft.faqs.map((item, itemIndex) => itemIndex === index ? { ...item, answer: event.target.value } : item) })} />
          </div>
        ))}
        <button type="button" className="text-sm font-semibold text-primary" onClick={() => setDraft({ ...draft, faqs: [...draft.faqs, { question: "", answer: "" }] })}>Add question</button>
        {notice ? <p className="text-sm">{notice}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>{pending ? "Saving" : draft.published ? "Publish guide" : "Save draft"}</Button>
          <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setDraft({ ...draft, slug: draft.slug ? `${draft.slug}-copy`.slice(0, 80) : "", title: draft.title ? `${draft.title} copy` : "", published: false })}>Duplicate</button>
          <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => void removeGuide()}>Archive</button>
          <a className="inline-flex min-h-11 items-center text-sm font-semibold text-primary" href={draft.slug ? `/knowledge/${draft.slug}` : "/knowledge"} target="_blank" rel="noreferrer">Preview</a>
        </div>
      </form>
    </div>
  );
}

function toggleAudience(current: Audience[], audience: Audience): Audience[] {
  const next = current.includes(audience) ? current.filter((item) => item !== audience) : [...current, audience];
  return next.length ? next : ["everyone"];
}

function replaceSection(sections: GuideSection[], index: number, section: GuideSection) {
  return sections.map((item, itemIndex) => (itemIndex === index ? section : item));
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40);
}
