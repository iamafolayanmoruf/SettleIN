import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { SkillsRequestForm } from "@/components/skills/request-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Skills Development & Learn a New Skill",
  description: "Request a personalised learning plan for a new skill or career in the UK.",
  path: "/skills-development",
});

export default function SkillsDevelopmentPage() {
  return (
    <>
      <PageHeader
        eyebrow="Skills Development"
        title="Build Your Future with the Right Skills"
        lead="Complete the form below and our team will prepare a personalised learning plan based on your experience, career goals and preferred learning style. We'll guide you through the best route to achieving your chosen career in the UK."
      />
      <SkillsRequestForm />
    </>
  );
}
