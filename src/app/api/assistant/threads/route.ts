import { createSupabaseServer } from "@/lib/supabase/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const messageSchema = z.object({
  id: z.string().min(1).max(80),
  role: z.enum(["user", "assistant"]),
  content: z.string().max(8000),
  sources: z.array(z.object({ label: z.string().max(120), href: z.string().max(300) })).max(6).optional(),
  followUps: z.array(z.string().max(160)).max(4).optional(),
  feedback: z.enum(["up", "down"]).optional(),
  createdAt: z.string().max(40),
});

const threadSchema = z.object({
  id: z.string().min(8).max(80),
  title: z.string().trim().min(1).max(80),
  updatedAt: z.string().max(40),
  messages: z.array(messageSchema).max(40),
});

async function session() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email_confirmed_at) return null;
  return { supabase, userId: data.user.id };
}

export async function GET() {
  const current = await session();
  if (!current) return Response.json({ threads: [] });
  const { data, error } = await current.supabase.from("assistant_threads").select("id, title, messages, updated_at").eq("user_id", current.userId).order("updated_at", { ascending: false }).limit(30);
  if (error) return Response.json({ threads: [] });
  return Response.json({
    threads: (data ?? []).map((row) => ({
      id: row.id,
      title: row.title,
      updatedAt: row.updated_at,
      messages: row.messages ?? [],
    })),
  });
}

export async function PUT(request: Request) {
  const current = await session();
  if (!current) return Response.json({ message: "Sign in to keep this conversation." }, { status: 401 });
  const parsed = threadSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "This conversation could not be saved." }, { status: 400 });
  const { error } = await current.supabase.from("assistant_threads").upsert({
    id: parsed.data.id,
    user_id: current.userId,
    title: parsed.data.title,
    messages: parsed.data.messages,
    updated_at: parsed.data.updatedAt,
  });
  if (error) return Response.json({ message: "This conversation is saved on this device." }, { status: 202 });
  return Response.json({ id: parsed.data.id });
}

export async function DELETE(request: Request) {
  const current = await session();
  if (!current) return Response.json({ message: "Sign in first." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return Response.json({ message: "Missing conversation." }, { status: 400 });
  await current.supabase.from("assistant_threads").delete().eq("user_id", current.userId).eq("id", id);
  return Response.json({ id });
}
