import { createServiceClient } from "@/lib/supabase/server";

export async function notifyAdmins(input: { kind: string; title: string; body?: string; href?: string }) {
  const admin = createServiceClient();
  if (!admin) return;
  await admin.from("admin_notifications").insert({
    kind: input.kind,
    title: input.title.slice(0, 160),
    body: (input.body ?? "").slice(0, 500),
    href: input.href ?? "/admin",
  });
}
