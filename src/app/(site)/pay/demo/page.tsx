import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoCheckout } from "@/components/payments/demo-checkout";

export const metadata: Metadata = {
  title: "Demo payment",
  robots: { index: false, follow: false },
};

export default function DemoPaymentPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-center text-muted">Opening demo payment…</p>}>
      <DemoCheckout />
    </Suspense>
  );
}
