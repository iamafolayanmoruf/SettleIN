import type { Metadata } from "next";
import { PayView } from "@/components/pickup/pay-view";

export const metadata: Metadata = {
  title: "Pay for pickup",
  robots: { index: false, follow: false },
};

export default function PayDraftPage() {
  return <PayView />;
}
