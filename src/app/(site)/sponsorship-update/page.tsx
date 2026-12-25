import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { RemoteSoftwareEngineer } from "@/components/sponsorship/member-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Sponsorship Update",
  description: "Premium job sponsorship updates after payment and a one-time code.",
  path: "/sponsorship-update",
});

export default function SponsorshipUpdatePage() {
  return (
    <>
      <PageHeader
        eyebrow="Sponsorship Update"
        title="Job sponsorship updates"
        lead="This premium service shares job sponsorship updates after payment and a one-time code."
      />
      <RemoteSoftwareEngineer serviceName="Sponsorship Update" returnPath="/sponsorship-update" />
    </>
  );
}
