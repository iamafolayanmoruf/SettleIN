import type { Metadata } from "next";
import { PayoutDesk } from "@/components/admin/payout-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Payouts",
  robots: { index: false, follow: false },
};

export default async function AdminPayoutsPage() {
  const access = await adminAccess();
  if (!canPath("/admin/payouts", access.permissions)) return <AccessDenied />;
  return <PayoutDesk />;
}
