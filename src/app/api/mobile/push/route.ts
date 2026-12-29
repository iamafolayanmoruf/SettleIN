import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to turn on notifications." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { token?: string; platform?: string; app?: string } | null;
  const token = body?.token?.trim() ?? "";
  if (token.length < 8) return Response.json({ message: "That device token is not valid." }, { status: 400 });
  const saved = await supabase.from("mobile_push_tokens").upsert({
    account_id: user.id,
    token,
    platform: body?.platform?.trim().slice(0, 20) || "",
    app: body?.app === "partner" ? "partner" : "user",
    updated_at: new Date().toISOString(),
  }, { onConflict: "account_id,token" });
  if (saved.error) return Response.json({ message: saved.error.message }, { status: 400 });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user) return Response.json({ message: "Sign in to update notifications." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token?.trim() ?? "";
  if (!token) return Response.json({ message: "Choose the device token to remove." }, { status: 400 });
  await supabase.from("mobile_push_tokens").delete().eq("account_id", user.id).eq("token", token);
  return Response.json({ ok: true });
}
