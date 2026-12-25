import { readSettings } from "@/lib/admin/settings";
import { answer } from "@/lib/assistant/answer";
import type { AssistantProfile, ChatTurn } from "@/lib/assistant/types";
import { createSupabaseServer } from "@/lib/supabase/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(2000) })).min(1).max(24),
  profile: z.object({
    city: z.string().trim().max(80).optional(),
    airport: z.string().trim().max(80).optional(),
    reason: z.string().trim().max(80).optional(),
  }).optional(),
});

const hits = new Map<string, { count: number; reset: number }>();

function allowed(userId: string) {
  const now = Date.now();
  const current = hits.get(userId);
  if (!current || current.reset < now) {
    hits.set(userId, { count: 1, reset: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= 20;
}

export async function POST(request: Request) {
  const settings = await readSettings();
  if (!settings.aiEnabled) return Response.json({ message: "SettlingAI is turned off." }, { status: 503 });
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "SettlingAI is not connected yet." }, { status: 503 });
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email_confirmed_at) return Response.json({ message: "Sign in to talk to SettlingAI." }, { status: 401 });
  if (!allowed(user.id)) return Response.json({ message: "Too many questions in a minute. Wait a moment and try again." }, { status: 429 });

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Send a shorter question and try again." }, { status: 400 });

  const { data: row } = await supabase.from("profiles").select("first_name, account_type, ai_disabled").eq("id", user.id).maybeSingle();
  if (row?.account_type === "partner") return Response.json({ message: "SettlingAI is the newcomer assistant." }, { status: 403 });
  if (row?.ai_disabled === true) return Response.json({ message: "SettlingAI is turned off for this account." }, { status: 403 });

  const profile: AssistantProfile = {
    firstName: row?.first_name || "",
    city: parsed.data.profile?.city || "",
    airport: parsed.data.profile?.airport || "",
    reason: parsed.data.profile?.reason || "",
  };
  const messages: ChatTurn[] = parsed.data.messages.slice(-12);
  const result = await answer(messages, profile);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const text = result.content;
      for (let index = 0; index < text.length; index += 64) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "token", text: text.slice(index, index + 64) })}\n\n`));
      }
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done", sources: result.sources, followUps: result.followUps })}\n\n`));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
