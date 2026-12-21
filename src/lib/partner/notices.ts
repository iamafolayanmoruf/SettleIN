import { getSupabase } from "@/lib/supabase/browser";

const seenKey = "settlingin-seen-notices";

export type AccountNotice = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  href: string;
};

export function noticeHref(title: string, body: string) {
  if (/job support|agencies and companies|details sent/i.test(`${title} ${body}`)) return "/dashboard/bookings?category=job";
  return "";
}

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
  return (data ?? []).map((row) => {
    const title = String(row.subject || "SettlingIN");
    const body = String(row.body || "");
    return {
      id: String(row.id),
      title,
      body,
      read: seen.has(String(row.id)),
      href: noticeHref(title, body),
    };
  });
}

export function markAccountNoticesRead(ids: string[]) {
  const seen = seenIds();
  for (const id of ids) seen.add(id);
  window.localStorage.setItem(seenKey, JSON.stringify([...seen]));
}
