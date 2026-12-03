import type { Metadata } from "next";
import { AdminPricing } from "@/components/pickup/admin-pricing";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Pickup pricing",
  robots: { index: false, follow: false },
};

export default async function PricingAdminPage() {
  const access = await adminAccess();
  if (!canPath("/admin/pricing", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  return <AdminPricing />;
}
