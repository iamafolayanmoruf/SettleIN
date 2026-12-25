import { readSettings } from "@/lib/admin/settings";
import { answer } from "@/lib/assistant/answer";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  question: z.string().trim().min(1).max(2000),
});

const hits = new Map<string, { count: number; reset: number }>();

function allowed(key: string) {
  const now = Date.now();
  const current = hits.get(key);
  if (!current || current.reset < now) {
    hits.set(key, { count: 1, reset: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= 20;
}

export async function POST(request: Request) {
  const settings = await readSettings();
  if (!settings.aiEnabled) return Response.json({ message: "Help Centre answers are turned off." }, { status: 503 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowed(ip)) return Response.json({ message: "Too many questions in a minute. Wait a moment and try again." }, { status: 429 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Send a shorter question and try again." }, { status: 400 });

  const result = await answer([{ role: "user", content: parsed.data.question }], {
    firstName: "",
    city: "",
    airport: "",
    reason: "",
  });
  return Response.json({ content: result.content, followUps: result.followUps, sources: result.sources });
}
