import { Suspense } from "react";
import { ItSupportRequestDetail } from "@/components/it-support/request-detail";

export default function RemoteItSupportRequestPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <ItSupportRequestDetail />
    </Suspense>
  );
}
