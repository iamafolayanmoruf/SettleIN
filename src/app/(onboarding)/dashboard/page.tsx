import type { Metadata } from "next";
import { DashboardView } from "@/components/onboarding/dashboard";

export const metadata: Metadata = {
  title: "Your plan",
  description: "The UK settlement plan saved on this device.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardView />;
}
