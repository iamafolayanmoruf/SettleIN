import type { Metadata } from "next";
import { DashboardHome } from "@/components/dashboard/home";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your SettlingIN dashboard and UK settlement journey.",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return <DashboardHome />;
}
