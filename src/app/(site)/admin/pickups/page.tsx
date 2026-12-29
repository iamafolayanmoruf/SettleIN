import type { Metadata } from "next";
import { AdminBookings } from "@/components/pickup/admin-bookings";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Airport Pickup Requests",
  robots: { index: false, follow: false },
};

export default async function AdminPickupsPage() {
  const access = await adminAccess();
  if (!canPath("/admin/pickups", access.permissions)) return <AccessDenied />;
  return <AdminBookings />;
}
