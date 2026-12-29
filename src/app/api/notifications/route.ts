import { sendDueBroadcasts } from "@/lib/admin/desk";
import { mapNotice } from "@/lib/notifications/map";
import { flushMobilePush } from "@/lib/notifications/push";
import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function session() {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return null;
  return { supabase, userId: user.id };
}

export async function GET() {
  const current = await session();
  if (!current) return Response.json({ message: "Sign in to see notifications." }, { status: 401 });
  const admin = createServiceClient();
  if (admin) await sendDueBroadcasts(admin);
  await flushMobilePush().catch(() => undefined);
  const { data, error } = await current.supabase
    .from("account_notices")
    .select("id, subject, body, category, href, kept, read_at, created_at")
    .eq("account_id", current.userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return Response.json({ message: "Notifications could not be loaded." }, { status: 500 });
  const notifications = (data ?? []).map(mapNotice);
  return Response.json({
    notifications,
    unread: notifications.filter((item) => !item.read).length,
  });
}

export async function POST(request: Request) {
  const current = await session();
  if (!current) return Response.json({ message: "Sign in to update notifications." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { action?: string; ids?: unknown; id?: unknown; kept?: unknown } | null;
  const action = body?.action ?? "";
  const ids = Array.isArray(body?.ids) ? body.ids.filter((item): item is string => typeof item === "string" && item.length > 0).slice(0, 100) : [];
  const id = typeof body?.id === "string" ? body.id : "";

  if (action === "read" && id) {
    const { error } = await current.supabase.from("account_notices").update({ read_at: new Date().toISOString() }).eq("account_id", current.userId).eq("id", id).is("read_at", null);
    if (error) return Response.json({ message: "The notification could not be marked as read." }, { status: 500 });
    return Response.json({ ok: true });
  }

  if (action === "read-all") {
    const { error } = await current.supabase.from("account_notices").update({ read_at: new Date().toISOString() }).eq("account_id", current.userId).is("read_at", null);
    if (error) return Response.json({ message: "Notifications could not be marked as read." }, { status: 500 });
    return Response.json({ ok: true });
  }

  if (action === "keep" && id) {
    const { error } = await current.supabase.from("account_notices").update({ kept: body?.kept !== false }).eq("account_id", current.userId).eq("id", id);
    if (error) return Response.json({ message: "The notification could not be kept." }, { status: 500 });
    return Response.json({ ok: true });
  }

  if (action === "delete" && (id || ids.length > 0)) {
    const targets = id ? [id] : ids;
    const { error } = await current.supabase.from("account_notices").delete().eq("account_id", current.userId).in("id", targets);
    if (error) return Response.json({ message: "The notification could not be deleted." }, { status: 500 });
    return Response.json({ ok: true });
  }

  if (action === "delete-read") {
    const { error } = await current.supabase.from("account_notices").delete().eq("account_id", current.userId).not("read_at", "is", null).eq("kept", false);
    if (error) return Response.json({ message: "Read notifications could not be deleted." }, { status: 500 });
    return Response.json({ ok: true });
  }

  return Response.json({ message: "That notification action is not available." }, { status: 400 });
}
