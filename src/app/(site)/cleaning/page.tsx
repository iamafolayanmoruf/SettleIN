import type { Metadata } from "next";
import { LocalServicePage } from "@/components/services/local-service-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Cleaning Services",
  description: "Request cleaning help for a room, flat, or house.",
  path: "/cleaning",
});

export default function CleaningPage() {
  return <LocalServicePage slug="cleaning" />;
}
