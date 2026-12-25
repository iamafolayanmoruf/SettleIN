import type { Metadata } from "next";
import { LocalServicePage } from "@/components/services/local-service-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Career Transition Support",
  description: "Ask for help changing role, sector, or returning to work in the UK.",
  path: "/career-transition",
});

export default function CareerTransitionPage() {
  return <LocalServicePage slug="career-transition" />;
}
