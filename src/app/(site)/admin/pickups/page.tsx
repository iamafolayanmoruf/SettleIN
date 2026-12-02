import type { Metadata } from "next";
import { AdminBookings } from "@/components/pickup/admin-bookings";

export const metadata: Metadata = {
  title: "Pickup bookings",
  robots: { index: false, follow: false },
};

export default function AdminPickupsPage() {
  return <AdminBookings />;
}
