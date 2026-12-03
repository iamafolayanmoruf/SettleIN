import { getSupabase } from "@/lib/supabase/browser";

const seenKey = "settlingin-seen-notices";

export type AccountNotice = {
  id: string;
  title: string;
  body: string;
  read: boolean;
};

function seenIds() {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const parsed = JSON.parse(window.localStorage.getItem(seenKey) || "[]") as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set<string>();
  }
}

export async function loadAccountNotices() {
  const supabase = getSupabase();
  if (!supabase) return [] as AccountNotice[];
  const { data } = await supabase.from("account_notices").select("id, subject, body").order("created_at", { ascending: false }).limit(20);
  const seen = seenIds();
  return (data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.subject || "SettlingIN"),
    body: String(row.body || ""),
    read: seen.has(String(row.id)),
  }));
}

export function markAccountNoticesRead(ids: string[]) {
  const seen = seenIds();
  for (const id of ids) seen.add(id);
  window.localStorage.setItem(seenKey, JSON.stringify([...seen]));
}
