import { recordServiceRequest } from "@/lib/requests/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (!supabase || !user?.email || !user.email_confirmed_at) {
    return Response.json({ message: "Sign in with a confirmed email before opening a ticket." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { subject?: string; message?: string } | null;
  const subject = body?.subject?.trim().slice(0, 120) ?? "";
  const message = body?.message?.trim().slice(0, 2000) ?? "";
  if (subject.length < 3) return Response.json({ message: "Add a subject for the ticket." }, { status: 400 });
  if (message.length < 5) return Response.json({ message: "Write a short message about the support you need." }, { status: 400 });
  const profile = await supabase.from("profiles").select("first_name, other_name, last_name").eq("id", user.id).maybeSingle();
  const name = [profile.data?.first_name, profile.data?.other_name, profile.data?.last_name].filter(Boolean).join(" ");
  const stamp = Date.now().toString(36).toUpperCase();
  const saved = await recordServiceRequest({
    id: `SUP-${stamp}`,
    userId: user.id,
    email: user.email,
    fullName: name,
    kind: "support",
    title: subject,
    summary: message,
  });
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
  return Response.json({ ok: true, message: "Ticket sent. It will take a few minutes for the support team to reply. You can chat with them on this page, and the ticket stays here after it ends." });
}
