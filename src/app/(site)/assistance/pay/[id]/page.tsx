import { Suspense } from "react";
import { AssistantPaymentPage } from "@/components/assistance/payment-page";

export default function AssistantPayPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <AssistantPaymentPage />
    </Suspense>
  );
}
