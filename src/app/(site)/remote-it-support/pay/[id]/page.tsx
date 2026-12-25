import { Suspense } from "react";
import { ItSupportPaymentPage } from "@/components/it-support/payment-page";

export default function RemoteItSupportPayPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <ItSupportPaymentPage />
    </Suspense>
  );
}
