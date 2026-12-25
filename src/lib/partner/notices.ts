import { mapNotice } from "@/lib/notifications/map";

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

export async function loadAccountNotices() {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  if (!response.ok) return [] as AccountNotice[];
  const body = (await response.json()) as { notifications?: { id: string; title: string; body: string; read: boolean; href: string }[] };
  return (body.notifications ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    body: item.body,
    read: item.read,
    href: item.href,
  }));
}

export function markAccountNoticesRead(ids: string[]) {
  void fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(ids.length === 1 ? { action: "read", id: ids[0] } : { action: "read-all" }),
  });
}

export { mapNotice };
