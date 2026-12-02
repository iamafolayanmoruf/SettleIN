import type { Metadata } from "next";
import { AdminAccommodationRequests } from "@/components/accommodation/admin-requests";

export const metadata: Metadata = {
  title: "Accommodation requests",
  robots: { index: false, follow: false },
};

export default function AdminAccommodationPage() {
  return <AdminAccommodationRequests />;
}