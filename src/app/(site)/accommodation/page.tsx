import type { Metadata } from "next";
import { AccommodationRequestForm } from "@/components/accommodation/request-form";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Find accommodation",
  description: "Tell SettlingIN what home you need in the UK and we will connect you with trusted accommodation partners.",
  path: "/accommodation",
});

export default function AccommodationPage() {
  return (
    <>
      <PageHeader
        eyebrow="Find accommodation"
        title="Find your perfect home in the UK"
        lead="Finding a place to live in a new country can be stressful. Tell us what you're looking for, and we'll connect you with trusted accommodation partners who match your needs and budget."
      />
      <AccommodationRequestForm />
    </>
  );
}
