import { loadAdminAnalytics, type AnalyticsRange } from "@/lib/admin/analytics";
import { adminAccess } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

const ranges = new Set<AnalyticsRange>(["today", "yesterday", "7d", "30d", "90d", "month", "last-month", "custom"]);

export async function GET(request: Request) {
  const access = await adminAccess();
  if (!access.admin) return Response.json({ message: "The admin session has expired." }, { status: 401 });
  const url = new URL(request.url);
  const range = url.searchParams.get("range") ?? "today";
  const chosen = ranges.has(range as AnalyticsRange) ? range as AnalyticsRange : "today";
  const analytics = await loadAdminAnalytics(chosen, url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? "");
  return Response.json(analytics);
}
