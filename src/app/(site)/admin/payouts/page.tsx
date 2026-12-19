import type { Metadata } from "next";
import { PayoutDesk } from "@/components/admin/payout-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const metadata: Metadata = {
  title: "Payouts",
  robots: { index: false, follow: false },
};

export default async function AdminPayoutsPage() {
  const access = await adminAccess();
  if (!canPath("/admin/payouts", access.permissions)) return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  return <PayoutDesk />;
}
