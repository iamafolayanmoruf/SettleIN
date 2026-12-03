import { createServiceClient, createSupabaseServer } from "@/lib/supabase/server";

export async function notifyAdmins(input: { kind: string; title: string; body?: string; href?: string }) {
  const payload = {
    kind: input.kind,
    title: input.title.slice(0, 160),
    body: (input.body ?? "").slice(0, 500),
    href: input.href ?? "/admin",
  };
  const admin = createServiceClient();
  if (admin) {
    await admin.from("admin_notifications").insert(payload);
    return;
  }
  const supabase = await createSupabaseServer();
  await supabase?.rpc("notify_admins", payload);
}
