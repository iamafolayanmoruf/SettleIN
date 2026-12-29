import type { Metadata } from "next";
import { AdminPricing } from "@/components/pickup/admin-pricing";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Pickup pricing",
  robots: { index: false, follow: false },
};

export default async function PricingAdminPage() {
  const access = await adminAccess();
  if (!canPath("/admin/pricing", access.permissions)) return <AccessDenied />;
  return <AdminPricing />;
}
