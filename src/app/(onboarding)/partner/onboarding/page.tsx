import type { Metadata } from "next";
import { PartnerOnboarding } from "@/components/partner/onboarding-wizard";

export const metadata: Metadata = {
  title: "Partner verification",
  robots: { index: false, follow: false },
};

export default function PartnerOnboardingPage() {
  return <PartnerOnboarding />;
}
