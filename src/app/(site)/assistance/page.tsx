import type { Metadata } from "next";
import { AssistanceRequestForm } from "@/components/assistance/request-form";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Personal assistance",
  description: "Book a personal assistant for viewings, registrations, and the errands of a first week in the UK.",
  path: "/assistance",
});

export default function AssistancePage() {
  return (
    <>
      <PageHeader
        eyebrow="Personal assistance"
        title="A person for the first busy week"
        lead="Book help for a viewing, a registration, or an errand you do not want to do alone. The request is saved to your account."
      />
      <AssistanceRequestForm />
    </>
  );
}
