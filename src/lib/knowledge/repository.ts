import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { guides as seeded } from "./catalog";
import type { Guide, KnowledgeEvent } from "./types";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

const filePath = path.join(process.cwd(), ".data", "knowledge.json");

type FileShape = { guides: Guide[]; events: { guideSlug: string; event: KnowledgeEvent; detail: string; createdAt: string }[] };

async function readFileStore(): Promise<FileShape> {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as FileShape;
  } catch {
    return { guides: [], events: [] };
  }
}

async function writeFileStore(next: FileShape) {
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(next));
  } catch {
    /* A hosted disk can be read-only. The database copy is the durable one. */
  }
}

function asGuide(value: unknown): Guide | null {
  if (!value || typeof value !== "object") return null;
  const guide = value as Guide;
  if (!guide.slug || !guide.title || !Array.isArray(guide.sections)) return null;
  return guide;
}

export async function listGuides(includeDrafts: boolean) {
  const bySlug = new Map(seeded.map((guide) => [guide.slug, guide]));
  const file = await readFileStore();
  for (const guide of file.guides) bySlug.set(guide.slug, guide);

  const admin = createServiceClient();
  const supabase = admin ?? (await createSupabaseServer());
  if (supabase) {
    const query = supabase.from("knowledge_guides").select("document");
    const { data } = includeDrafts && admin ? await query : await query.eq("published", true);
    for (const row of data ?? []) {
      const guide = asGuide(row.document);
      if (guide) bySlug.set(guide.slug, guide);
    }
  }

  const all = [...bySlug.values()];
  const now = Date.now();
  return includeDrafts ? all : all.filter((guide) => guide.published && !guide.archived && (!guide.publishAt || new Date(guide.publishAt).getTime() <= now));
}

export async function getPublishedGuide(slug: string) {
  const guides = await listGuides(false);
  return guides.find((guide) => guide.slug === slug) ?? null;
}

export async function saveGuide(guide: Guide) {
  const admin = createServiceClient();
  if (admin) {
    const { error } = await admin.from("knowledge_guides").upsert({ slug: guide.slug, document: guide, published: guide.published, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
  }
  const file = await readFileStore();
  const guides = [guide, ...file.guides.filter((item) => item.slug !== guide.slug)];
  await writeFileStore({ ...file, guides });
  return guide;
}

export async function recordEvent(guideSlug: string, event: KnowledgeEvent, detail: string) {
  const entry = { guideSlug, event, detail: detail.slice(0, 240), createdAt: new Date().toISOString() };
  const supabase = await createSupabaseServer();
  if (supabase) {
    await supabase.from("knowledge_events").insert({ guide_slug: guideSlug, event, detail: entry.detail });
  }
  const file = await readFileStore();
  await writeFileStore({ ...file, events: [entry, ...file.events].slice(0, 500) });
}

export async function eventSummary() {
  const file = await readFileStore();
  const rows = [...file.events];
  const admin = createServiceClient();
  if (admin) {
    const { data } = await admin.from("knowledge_events").select("guide_slug, event, detail, created_at").order("created_at", { ascending: false }).limit(500);
    for (const row of data ?? []) rows.push({ guideSlug: row.guide_slug, event: row.event, detail: row.detail, createdAt: row.created_at });
  }
  const counts = new Map<string, { views: number; helpful: number; notHelpful: number; bookmarks: number }>();
  const searches = new Map<string, number>();
  for (const row of rows) {
    if (row.event === "search") {
      const term = row.detail.trim().toLowerCase();
      if (term) searches.set(term, (searches.get(term) ?? 0) + 1);
      continue;
    }
    const current = counts.get(row.guideSlug) ?? { views: 0, helpful: 0, notHelpful: 0, bookmarks: 0 };
    if (row.event === "view") current.views += 1;
    if (row.event === "helpful") current.helpful += 1;
    if (row.event === "not_helpful") current.notHelpful += 1;
    if (row.event === "bookmark") current.bookmarks += 1;
    counts.set(row.guideSlug, current);
  }
  return {
    guides: [...counts.entries()].map(([slug, stats]) => ({ slug, ...stats })),
    searches: [...searches.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([term, count]) => ({ term, count })),
  };
}
