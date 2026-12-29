import { createServiceClient } from "@/lib/supabase/server";

type QueueRow = { id: string; account_id: string; title: string; body: string; href: string };

export async function flushMobilePush() {
  const admin = createServiceClient();
  if (!admin) return 0;
  const queued = await admin.from("mobile_push_queue").select("id, account_id, title, body, href").is("sent_at", null).order("created_at", { ascending: true }).limit(40);
  const rows = (queued.data ?? []) as QueueRow[];
  if (!rows.length) return 0;
  const accountIds = [...new Set(rows.map((row) => row.account_id))];
  const tokens = await admin.from("mobile_push_tokens").select("account_id, token").in("account_id", accountIds);
  const byAccount = new Map<string, string[]>();
  for (const row of tokens.data ?? []) {
    const list = byAccount.get(row.account_id) ?? [];
    list.push(row.token);
    byAccount.set(row.account_id, list);
  }
  const messages = rows.flatMap((row) => (byAccount.get(row.account_id) ?? []).map((token) => ({
    to: token,
    sound: "default",
    title: row.title,
    body: row.body,
    data: { href: row.href },
  })));
  if (messages.length) {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    }).catch(() => undefined);
  }
  await admin.from("mobile_push_queue").update({ sent_at: new Date().toISOString() }).in("id", rows.map((row) => row.id));
  return rows.length;
}
