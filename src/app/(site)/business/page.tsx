import type { Metadata } from "next";
import { PartnersPage } from "@/components/marketing/partners";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Business",
  description: "Join SettlingIN as a driver, tutor, assistant, recruiter or regulated firm helping newcomers settle in the UK.",
  path: "/business",
});

export default function BusinessRoute() {
  return <PartnersPage />;
}
