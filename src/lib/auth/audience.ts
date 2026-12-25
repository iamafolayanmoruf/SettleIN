import type { AccountType } from "./types";

const individualPrefixes = ["/accommodation", "/recruitment", "/airport-pickup", "/assistance", "/services", "/download", "/get-started", "/features"];

const individualDashboard = new Set(["bookings", "accommodation", "career", "checklist", "services", "assistant", "support"]);
const partnerDashboard = new Set(["requests", "earnings", "calendar", "reviews", "verification", "payouts"]);

export function homeFor(accountType: AccountType) {
  return accountType === "partner" ? "/business" : "/";
}

export function audienceRedirect(path: string, accountType: AccountType) {
  if (path.startsWith("/api") || path.startsWith("/auth")) return null;
  const section = path.startsWith("/dashboard/") ? path.split("/")[2] : "";
  if (accountType === "individual") {
    if (path === "/partner" || path.startsWith("/partner/") || path === "/business" || path.startsWith("/business/")) return "/";
    // /dashboard/requests is the partner queue. /dashboard/requests/:id is a member's own request.
    if (section === "requests" && path.split("/").length > 3) return null;
    if (section && partnerDashboard.has(section)) return "/dashboard";
    return null;
  }
  if (path === "/" || individualPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return "/business";
  if (section && individualDashboard.has(section)) return "/dashboard";
  return null;
}
