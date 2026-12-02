import type { Metadata } from "next";
import { AdminPricing } from "@/components/pickup/admin-pricing";

export const metadata: Metadata = {
  title: "Pickup pricing",
  robots: { index: false, follow: false },
};

export default function PricingAdminPage() {
  return <AdminPricing />;
}
