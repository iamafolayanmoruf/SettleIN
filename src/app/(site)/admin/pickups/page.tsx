import type { Metadata } from "next";
import { RequestDesk } from "@/components/admin/request-desk";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Airport Pickup Request",
  robots: { index: false, follow: false },
};

export default async function AdminPickupsPage() {
  const access = await adminAccess();
  if (!canPath("/admin/pickups", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const listed = await listAdminServiceRequests("pickup");
  return <RequestDesk kind="pickup" title="Airport Pickup Request" initial={listed.requests} hint={listed.message} />;
}
