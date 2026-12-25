import { notificationCategories, type NotificationCategory } from "./types";

const rules: { category: NotificationCategory; pattern: RegExp }[] = [
  { category: "UK CV Assistant", pattern: /\b(cv|curriculum vitae|resume)\b/i },
  { category: "Driving Lessons", pattern: /driv(e|ing)|instructor|theory test|lesson reminder/i },
  { category: "Airport Pickup", pattern: /airport|pickup|pick-up|driver|flight|ride|fare/i },
  { category: "Accommodation", pattern: /accommodation|property|viewing|housing|stay/i },
  { category: "Job Support", pattern: /job|recruit|interview|agenc|employer|career/i },
  { category: "Help Centre", pattern: /support|ticket|help centre|help center/i },
  { category: "Payments", pattern: /payment|invoice|subscription|receipt|paid|payout/i },
  { category: "Account", pattern: /welcome|email verified|password|profile|verification|document|account/i },
  { category: "System Update", pattern: /maintenance|security|feature|announcement|platform|service update/i },
];

export function isNotificationCategory(value: string): value is NotificationCategory {
  return (notificationCategories as readonly string[]).includes(value);
}

export function classifyNotification(title: string, body: string, stored = ""): NotificationCategory {
  if (isNotificationCategory(stored)) return stored;
  const text = `${title} ${body}`;
  return rules.find((rule) => rule.pattern.test(text))?.category ?? "System Update";
}

export function notificationHref(title: string, body: string, stored = "") {
  if (stored) return stored;
  const category = classifyNotification(title, body);
  if (category === "Airport Pickup") return "/dashboard/bookings";
  if (category === "Accommodation") return "/dashboard/bookings";
  if (category === "Job Support" || category === "UK CV Assistant") return "/dashboard/bookings?category=job";
  if (category === "Driving Lessons") return "/dashboard/bookings";
  if (category === "Help Centre") return "/dashboard/support";
  if (category === "Payments") return "/dashboard/bookings";
  if (category === "Account") return "/dashboard/profile";
  return "/dashboard/notifications";
}

export function previewText(body: string) {
  const clean = body.replace(/\s+/g, " ").trim();
  return clean.length > 110 ? `${clean.slice(0, 107)}…` : clean;
}
