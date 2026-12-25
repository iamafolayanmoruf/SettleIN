import type { Metadata } from "next";
import { HelpAsk } from "@/components/marketing/help-ask";
import { HelpExplorer } from "@/components/marketing/help-explorer";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Help centre",
  description: "Answers on airports, housing, jobs, banking, healthcare, transport, visas, tax and emergencies in the UK.",
  path: "/help",
});

export default function HelpPage() {
  return (
    <>
      <PageHeader
        eyebrow="Help centre"
        title="Find the answer, then the official page."
        lead="Search by the task in front of you. These answers are general. Your visa and GOV.UK decide the parts that are personal."
      />
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <HelpAsk />
        <HelpExplorer />
      </div>
    </>
  );
}
