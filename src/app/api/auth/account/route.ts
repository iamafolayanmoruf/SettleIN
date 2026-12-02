import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function DELETE() {
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "Supabase is not connected." }, { status: 503 });
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return Response.json({ message: "Sign in again to delete this account." }, { status: 401 });
  const admin = createServiceClient();
  if (!admin) {
    return Response.json({ message: "Account deletion needs the Supabase service role key on the server." }, { status: 503 });
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return Response.json({ message: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
