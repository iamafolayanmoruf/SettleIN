import type { Metadata } from "next";
import { BookingFlow } from "@/components/pickup/booking-flow";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Airport pickup",
  description: "Book a UK airport pickup and see the distance, travel time and fare before you confirm.",
  path: "/airport-pickup",
});

export default function AirportPickupPage() {
  return <BookingFlow />;
}
