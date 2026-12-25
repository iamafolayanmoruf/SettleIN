import type { Metadata } from "next";
import { PaymentCentreScreen } from "@/components/dashboard/payment-centre-screen";

export const metadata: Metadata = {
  title: "Payments",
  robots: { index: false, follow: false },
};

export default function DashboardPaymentsPage() {
  return <PaymentCentreScreen />;
}
