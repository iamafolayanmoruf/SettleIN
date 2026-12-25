import type { Metadata } from "next";
import { CvRequestForm } from "@/components/cv/request-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "UK CV Assistant",
  description: "Get a professionally written UK-standard CV.",
  path: "/uk-cv-assistant",
});

export default function UkCvAssistantPage() {
  return (
    <>
      <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-primary">UK CV Assistant</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] text-balance md:text-5xl">Get Your CV Professionally Written for the UK Job Market</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">Increase your chances of getting interviews with a professionally written UK-standard CV.</p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted">If you already have a CV, upload it and our team will rewrite it to UK employer standards.</p>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted">If you don&apos;t have a CV, simply tell us about the job you want to apply for, your work experience, education and skills, and our team will create a professional CV from scratch.</p>
        </div>
      </header>
      <CvRequestForm />
    </>
  );
}
