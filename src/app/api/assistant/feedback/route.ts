import { createSupabaseServer } from "@/lib/supabase/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  threadId: z.string().min(1).max(80),
  messageId: z.string().min(1).max(80),
  rating: z.enum(["up", "down"]),
});

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!supabase || !parsed.success) return Response.json({ ok: true });
  const { data } = await supabase.auth.getUser();
  if (!data.user) return Response.json({ ok: true });
  await supabase.from("assistant_feedback").insert({
    user_id: data.user.id,
    thread_id: parsed.data.threadId,
    message_id: parsed.data.messageId,
    rating: parsed.data.rating,
  });
  return Response.json({ ok: true });
}
