import type { Metadata } from "next";
import { RequestDetailScreen } from "@/components/requests/detail-screen";

export const metadata: Metadata = {
  title: "Request details",
  robots: { index: false, follow: false },
};

export default async function RequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RequestDetailScreen id={id} />;
}
