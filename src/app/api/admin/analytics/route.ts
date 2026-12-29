import { loadAdminAnalytics, type AdminAnalytics, type AnalyticsRange } from "@/lib/admin/analytics";
import { adminAccess, hasPermission } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

const ranges = new Set<AnalyticsRange>(["today", "yesterday", "7d", "30d", "90d", "month", "last-month", "custom"]);

export async function GET(request: Request) {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const url = new URL(request.url);
  const range = url.searchParams.get("range") ?? "today";
  const chosen = ranges.has(range as AnalyticsRange) ? range as AnalyticsRange : "today";
  const analytics = await loadAdminAnalytics(chosen, url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? "");
  return Response.json(redactAnalytics(analytics, access.permissions, access.super));
}

function redactAnalytics(analytics: AdminAnalytics, permissions: string[], superAdmin: boolean) {
  if (superAdmin || hasPermission(permissions, ["payments.view", "payments.revenue"])) return analytics;
  const zero = { value: 0, previous: 0, change: 0, direction: "flat" as const };
  return {
    ...analytics,
    pendingAmount: { pence: 0, count: 0, change: zero },
    revenue: { today: 0, week: 0, month: 0, lifetime: 0, change: zero },
    revenueShare: [],
    revenueDays: [],
    finance: { ...analytics.finance, revenue: 0, pending: 0, paid: 0, refunds: 0, outstanding: 0, average: 0, profit: 0, commission: 0, completedTrips: 0 },
  };
}
