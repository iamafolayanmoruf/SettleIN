import { classifyNotification, notificationHref, previewText } from "./category";
import type { UserNotification } from "./types";

type NoticeRow = {
  id: string;
  subject?: string | null;
  body?: string | null;
  category?: string | null;
  href?: string | null;
  kept?: boolean | null;
  read_at?: string | null;
  created_at?: string | null;
};

export function mapNotice(row: NoticeRow): UserNotification {
  const title = String(row.subject || "SettlingIN").trim() || "SettlingIN";
  const body = String(row.body || "").trim();
  return {
    id: String(row.id),
    title,
    body,
    preview: previewText(body),
    category: classifyNotification(title, body, String(row.category || "")),
    href: notificationHref(title, body, String(row.href || "")),
    read: Boolean(row.read_at),
    kept: Boolean(row.kept),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}
