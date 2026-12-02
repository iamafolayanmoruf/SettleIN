import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { RecruitmentSearch } from "@/components/recruitment/search";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Find trusted recruitment agencies",
  description: "SettlingIN introduces newcomers to recruitment agencies near them. We do not employ candidates or offer jobs directly.",
  path: "/recruitment",
});

export default function RecruitmentPage() {
  return (
    <>
      <PageHeader
        eyebrow="Work in the UK"
        title="Find Trusted Recruitment Agencies Near You"
        lead="Looking for work in the UK? We'll connect you with trusted recruitment agencies near your location that specialise in the type of work you're looking for."
      />
      <RecruitmentSearch />
    </>
  );
}
