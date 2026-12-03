import { recordEvent } from "@/lib/knowledge/repository";
import type { KnowledgeEvent } from "@/lib/knowledge/types";
import { z } from "zod";

const events = ["view", "helpful", "not_helpful", "bookmark", "complete", "search", "report"] as const;

const bodySchema = z.object({
  guideSlug: z.string().trim().max(80).default(""),
  event: z.enum(events),
  detail: z.string().trim().max(240).default(""),
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ ok: false }, { status: 400 });
  await recordEvent(parsed.data.guideSlug, parsed.data.event as KnowledgeEvent, parsed.data.detail);
  return Response.json({ ok: true });
}
