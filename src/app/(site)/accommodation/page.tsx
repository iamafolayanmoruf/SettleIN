import type { Metadata } from "next";
import { AccommodationRequestForm } from "@/components/accommodation/request-form";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Request for accommodation",
  description: "Tell SettlingIN what home you need in the UK and the support team will look for a place.",
  path: "/accommodation",
});

export default function AccommodationPage() {
  return (
    <>
      <PageHeader
        eyebrow="Accommodation Assistance"
        title="Request for accommodation"
        lead="Your name, email, and phone are filled in from your account. Add the place you want, then send the request. You will see each stage on the next page."
      />
      <AccommodationRequestForm />
    </>
  );
}
