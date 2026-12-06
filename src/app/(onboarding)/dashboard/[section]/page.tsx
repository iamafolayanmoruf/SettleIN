import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SectionScreen } from "@/components/dashboard/section-screen";

const sections = ["bookings", "checklist", "services", "assistant", "support", "notifications", "profile", "settings", "requests", "earnings", "calendar", "reviews", "verification", "payouts", "accommodation", "career"];

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!sections.includes(section)) notFound();
  return <SectionScreen section={section} />;
}
