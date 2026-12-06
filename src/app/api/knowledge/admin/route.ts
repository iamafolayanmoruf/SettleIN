import { audiences, categoryIds } from "@/lib/knowledge/types";
import { eventSummary, listGuides, saveGuide } from "@/lib/knowledge/repository";
import type { Guide } from "@/lib/knowledge/types";
import { requirePermission } from "@/lib/admin/permissions";
import { z } from "zod";

const guideSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]{3,80}$/),
  title: z.string().trim().min(4).max(140),
  excerpt: z.string().trim().min(8).max(280),
  category: z.enum(categoryIds),
  audiences: z.array(z.enum(audiences)).min(1).max(5),
  minutes: z.number().int().min(1).max(40),
  updated: z.string().trim().max(20),
  author: z.string().trim().min(2).max(80),
  featured: z.boolean(),
  popular: z.boolean(),
  published: z.boolean(),
  seoTitle: z.string().trim().max(140).optional(),
  seoDescription: z.string().trim().max(300).optional(),
  pinned: z.boolean().optional(),
  archived: z.boolean().optional(),
  publishAt: z.string().trim().max(40).optional(),
  keywords: z.array(z.string().trim().min(1).max(40)).max(20),
  imageUrl: z.string().max(300_000),
  sections: z.array(z.object({
    id: z.string().trim().min(1).max(80),
    title: z.string().trim().min(2).max(140),
    paragraphs: z.array(z.string().trim().min(1).max(1200)).min(1).max(6),
    tip: z.string().trim().max(400).optional(),
    warning: z.string().trim().max(400).optional(),
    video: z.string().trim().max(300).optional(),
    bullets: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
    checklist: z.array(z.string().trim().min(1).max(200)).max(8).optional(),
    offers: z.array(z.object({
      name: z.string().trim().min(2).max(80),
      summary: z.string().trim().min(8).max(500),
      points: z.array(z.string().trim().min(2).max(160)).max(8),
      href: z.string().trim().url().max(300),
      label: z.string().trim().min(2).max(60),
      note: z.string().trim().min(8).max(300),
    })).max(4).optional(),
    cards: z.array(z.object({
      name: z.string().trim().min(2).max(80),
      overview: z.string().trim().min(8).max(400),
      points: z.array(z.string().trim().min(2).max(160)).max(6),
      href: z.string().trim().url().max(300),
    })).max(16).optional(),
    links: z.array(z.object({ label: z.string().trim().min(2).max(80), href: z.string().trim().min(1).max(200) })).max(4).optional(),
  })).min(1).max(10),
  faqs: z.array(z.object({ question: z.string().trim().min(4).max(180), answer: z.string().trim().min(4).max(600) })).max(8),
  services: z.array(z.object({ href: z.string().trim().min(1).max(300), title: z.string().trim().min(2).max(80), body: z.string().trim().min(2).max(180) })).max(4),
  closing: z.object({
    title: z.string().trim().min(4).max(140),
    body: z.string().trim().min(8).max(400),
    actions: z.array(z.object({ href: z.string().trim().min(1).max(200), label: z.string().trim().min(2).max(60) })).min(1).max(4),
  }).optional(),
});

export async function GET() {
  const gate = await requirePermission("articles");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const [guides, analytics] = await Promise.all([listGuides(true), eventSummary()]);
  return Response.json({ guides, analytics });
}

export async function DELETE(request: Request) {
  const gate = await requirePermission("articles");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const body = await request.json().catch(() => null) as { slug?: string } | null;
  if (!body?.slug) return Response.json({ message: "Choose a guide." }, { status: 400 });
  const guides = await listGuides(true);
  const current = guides.find((guide) => guide.slug === body.slug);
  if (!current) return Response.json({ message: "That guide is not on the desk." }, { status: 404 });
  await saveGuide({ ...current, archived: true, published: false, updated: new Date().toISOString().slice(0, 10) });
  return Response.json({ message: "Archived." });
}

export async function PUT(request: Request) {
  const gate = await requirePermission("articles");
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const parsed = guideSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Check the title, the category, and that each section has a paragraph." }, { status: 400 });
  const guide = { ...parsed.data, updated: parsed.data.updated || new Date().toISOString().slice(0, 10) } as Guide;
  try {
    const saved = await saveGuide(guide);
    return Response.json({ guide: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "The guide could not be saved.";
    return Response.json({ message }, { status: 400 });
  }
}
