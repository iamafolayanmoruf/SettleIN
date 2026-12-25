import { Suspense } from "react";
import { DocumentPaymentPage } from "@/components/documents/payment-page";

export default function DocumentPayPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <DocumentPaymentPage />
    </Suspense>
  );
}
