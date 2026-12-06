import type { Metadata } from "next";
import { RequestDesk } from "@/components/admin/request-desk";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Accommodation requests",
  robots: { index: false, follow: false },
};

export default async function AdminAccommodationPage() {
  const access = await adminAccess();
  if (!canPath("/admin/accommodation", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const listed = await listAdminServiceRequests("accommodation");
  return (
    <RequestDesk kind="accommodation" title="Accommodation requests" initial={listed.requests} hint={listed.message} />
  );
}