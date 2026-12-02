import type { Metadata } from "next";
import { Suspense } from "react";
import { ReceivedView } from "@/components/accommodation/received-view";

export const metadata: Metadata = {
  title: "Request received",
  robots: { index: false, follow: false },
};

export default function ReceivedPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-center text-muted">Saving your request…</p>}>
      <ReceivedView />
    </Suspense>
  );
}
