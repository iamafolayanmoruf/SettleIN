import type { Metadata } from "next";
import { LiveTripsDesk } from "@/components/admin/live-trips-desk";
import { adminAccess } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Live Trips",
  robots: { index: false, follow: false },
};

export default async function AdminLiveTripsPage() {
  const access = await adminAccess();
  if (!access.super) return <p className="text-sm leading-6 text-muted">Only an administrator can view live driver tracking.</p>;
  return <LiveTripsDesk />;
}
