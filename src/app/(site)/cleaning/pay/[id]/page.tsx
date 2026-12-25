import { Suspense } from "react";
import { CleaningPaymentPage } from "@/components/cleaning/payment-page";

export default function CleaningPayPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <CleaningPaymentPage />
    </Suspense>
  );
}
