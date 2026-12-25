import { Suspense } from "react";
import { CleaningBookingDetail } from "@/components/cleaning/booking-detail";

export default function CleaningBookingPage() {
  return (
    <Suspense fallback={<p className="px-5 py-12 text-sm text-muted">Loading…</p>}>
      <CleaningBookingDetail />
    </Suspense>
  );
}
