import type { Metadata } from "next";
import { OnboardingWizard } from "@/components/onboarding/wizard";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Get started",
  description:
    "Answer a few questions and SettlingIN will create a personalised plan for arriving and settling in the United Kingdom.",
  path: "/get-started",
});

export default function GetStartedPage() {
  return <OnboardingWizard />;
}
