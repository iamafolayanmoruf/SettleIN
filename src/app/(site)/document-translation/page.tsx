import type { Metadata } from "next";
import { LocalServicePage } from "@/components/services/local-service-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Document Translation",
  description: "Request translation for the documents you need while settling in the UK.",
  path: "/document-translation",
});

export default function DocumentTranslationPage() {
  return <LocalServicePage slug="translation" />;
}
