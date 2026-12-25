import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { RemoteSoftwareEngineer } from "@/components/sponsorship/member-page";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Remote Software Engineer",
  description: "Premium job sponsorship updates for remote software engineer roles.",
  path: "/remote-software-engineer",
});

export default function RemoteSoftwareEngineerPage() {
  return (
    <>
      <PageHeader
        eyebrow="Remote Software Engineer"
        title="Job sponsorship updates"
        lead="This premium service shares job sponsorship updates after payment and a one-time code."
      />
      <RemoteSoftwareEngineer />
    </>
  );
}
