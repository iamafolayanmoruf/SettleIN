import { requirePermission } from "@/lib/admin/permissions";
import { loadSnapshot } from "@/lib/admin/snapshot";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const gate = await requirePermission(["reports.export", "reports.view", "reports"]);
  if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
  const type = new URL(request.url).searchParams.get("type") || "users";
  const snapshot = await loadSnapshot();
  const rows = reportRows(type, snapshot);
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="settlingin-${type}.csv"`,
    },
  });
}

function reportRows(type: string, snapshot: Awaited<ReturnType<typeof loadSnapshot>>) {
  if (type === "partners") return [["name", "email", "role", "verification"], ...snapshot.users.filter((user) => user.accountType === "partner").map((user) => [user.name, user.email, user.partnerRole, user.verification])];
  if (type === "bookings") return [["id", "service", "place", "status"], ...snapshot.accommodation.map((item) => [item.id, "accommodation", item.city, item.status]), ...snapshot.jobs.map((item) => [item.id, "job", item.city, "submitted"]), ...snapshot.assistance.map((item) => [item.id, "assistance", item.city, "submitted"])];
  if (type === "pickups") return [["reference", "passenger", "airport", "status", "pence"], ...snapshot.pickups.map((item) => [item.reference, item.passenger, item.airport, item.status, String(item.totalPence)])];
  if (type === "guides") return [["slug", "title", "category", "published"], ...snapshot.guides.map((guide) => [guide.slug, guide.title, guide.category, guide.published ? "yes" : "no"])];
  return [["name", "email", "phone", "status"], ...snapshot.users.map((user) => [user.name, user.email, user.phone, user.status])];
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
