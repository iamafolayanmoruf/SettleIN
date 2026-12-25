import type { Metadata } from "next";
import { LocalServicePage } from "@/components/services/local-service-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "UK Citizenship & Life in the UK Test Preparation",
  description: "Ask for help preparing for the Life in the UK test and citizenship application steps.",
  path: "/citizenship-test",
});

export default function CitizenshipTestPage() {
  return <LocalServicePage slug="citizenship" />;
}
