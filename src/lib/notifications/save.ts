import type { SupabaseClient } from "@supabase/supabase-js";
import { classifyNotification, notificationHref } from "./category";
import { flushMobilePush } from "./push";

export async function saveAccountNotice(
  client: SupabaseClient,
  input: { accountId: string; title: string; body: string; category?: string; href?: string },
) {
  const title = input.title.trim().slice(0, 140);
  const body = input.body.trim().slice(0, 2000);
  if (!input.accountId || !body) return false;
  const category = classifyNotification(title, body, input.category ?? "");
  const href = notificationHref(title, body, input.href ?? "");
  const { error } = await client.from("account_notices").insert({
    account_id: input.accountId,
    channel: "in_app",
    subject: title,
    body,
    category,
    href,
  });
  if (!error) await flushMobilePush().catch(() => undefined);
  return !error;
}
