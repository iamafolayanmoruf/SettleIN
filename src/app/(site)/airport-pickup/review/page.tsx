import type { Metadata } from "next";
import { ReviewView } from "@/components/pickup/review-view";

export const metadata: Metadata = {
  title: "Review airport pickup",
  robots: { index: false, follow: false },
};

export default function ReviewPage() {
  return <ReviewView />;
}
