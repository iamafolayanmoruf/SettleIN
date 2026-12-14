import type { Metadata } from "next";
import { AccommodationSupportDesk } from "@/components/accommodation/support-desk";
import { CategoryDesk } from "@/components/admin/category-desk";
import { listAdminServiceRequests } from "@/lib/requests/admin-list";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Accommodation Request",
  robots: { index: false, follow: false },
};

export default async function AdminAccommodationPage() {
  const access = await adminAccess();
  if (!canPath("/admin/accommodation", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  const listed = await listAdminServiceRequests("accommodation");
  return (
    <div className="grid gap-12">
      <AccommodationSupportDesk />
      <CategoryDesk kind="accommodation" initial={listed.requests} hint={listed.message} />
    </div>
  );
}