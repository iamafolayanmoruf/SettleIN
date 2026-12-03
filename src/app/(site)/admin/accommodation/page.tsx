import type { Metadata } from "next";
import { AdminAccommodationRequests } from "@/components/accommodation/admin-requests";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Accommodation requests",
  robots: { index: false, follow: false },
};

export default async function AdminAccommodationPage() {
  const access = await adminAccess();
  if (!canPath("/admin/accommodation", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  return <AdminAccommodationRequests />;
}