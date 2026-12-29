import type { Metadata } from "next";
import { LiveTripsDesk } from "@/components/admin/live-trips-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Live Trips",
  robots: { index: false, follow: false },
};

export default async function AdminLiveTripsPage() {
  const access = await adminAccess();
  if (!canPath("/admin/live-trips", access.permissions)) return <AccessDenied />;
  return <LiveTripsDesk />;
}
