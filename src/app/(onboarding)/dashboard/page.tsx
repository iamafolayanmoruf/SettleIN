import type { Metadata } from "next";
import { HomeScreen } from "@/components/dashboard/home-screen";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your SettlingIN dashboard.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <HomeScreen />;
}
