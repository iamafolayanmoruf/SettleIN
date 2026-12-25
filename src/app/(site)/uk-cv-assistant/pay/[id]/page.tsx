import { Suspense } from "react";
import { CvPaymentPage } from "@/components/cv/payment-page";

export default function UkCvPaymentPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <CvPaymentPage />
    </Suspense>
  );
}
