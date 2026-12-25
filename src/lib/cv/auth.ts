import { createSupabaseServer } from "@/lib/supabase/server";

export async function signedInCvUser() {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email || !user.email_confirmed_at) return null;
  const profile = await supabase.from("profiles").select("first_name, last_name").eq("id", user.id).maybeSingle();
  const name = [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(" ") || user.email;
  return { id: user.id, email: user.email, name };
}
