import type { Metadata } from "next";
import { LocalServicePage } from "@/components/services/local-service-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Removals and Relocation Van Services",
  description: "Request removals and relocation van help for a move in the UK.",
  path: "/removals",
});

export default function RemovalsPage() {
  return <LocalServicePage slug="removals" />;
}
