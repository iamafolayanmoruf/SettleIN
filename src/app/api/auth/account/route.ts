import { removeAssistanceForAccount } from "@/lib/assistance/store";
import { removeBookingsForEmail } from "@/lib/pickup/store";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function removeFiles(supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServer>>>, userId: string) {
  for (const bucket of ["profile-photos", "driver-documents"]) {
    const listed = await supabase.storage.from(bucket).list(userId, { limit: 100 });
    const paths = (listed.data ?? []).map((file) => `${userId}/${file.name}`);
    if (paths.length) await supabase.storage.from(bucket).remove(paths);
  }
}

export async function DELETE() {
  const supabase = await createSupabaseServer();
  if (!supabase) return Response.json({ message: "Supabase is not connected." }, { status: 503 });
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email) return Response.json({ message: "Sign in again to delete this account." }, { status: 401 });
  await removeFiles(supabase, user.id);
  const deleted = await supabase.rpc("delete_own_account");
  if (deleted.error) {
    const detail = deleted.error.message;
    const message = /sign in again|already gone|could not be removed/i.test(detail) ? detail : "The account could not be deleted. Sign in again and retry.";
    return Response.json({ message }, { status: 500 });
  }
  await Promise.all([
    removeAssistanceForAccount(user.id, user.email).catch(() => undefined),
    removeBookingsForEmail(user.email).catch(() => undefined),
  ]);
  return Response.json({ ok: true });
}
