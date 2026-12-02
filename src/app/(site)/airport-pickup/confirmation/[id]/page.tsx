import type { Metadata } from "next";
import { ConfirmationView } from "@/components/pickup/confirmation-view";

export const metadata: Metadata = {
  title: "Pickup confirmed",
  robots: { index: false, follow: false },
};

export default async function ConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  return <ConfirmationView bookingId={id} sessionId={query.session_id} />;
}
