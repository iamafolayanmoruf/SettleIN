import type { Metadata } from "next";
import { StartForm } from "@/components/marketing/forms";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Get started",
  description: "Tell SettleIn why you are coming to the UK and which city you are heading to. We will prepare your relocation plan.",
  path: "/get-started",
});

export default function GetStartedPage() {
  return (
    <>
      <PageHeader
        eyebrow="Get started"
        title="Tell us why you're coming."
        lead="Three details. We use them to shape the plan: before you fly, arrival day, and the first month."
      />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:px-8 lg:grid-cols-2">
        <StartForm />
        <ol className="grid gap-4">
          {[
            ["Create your account.", "You will set a password in the app, not on this page."],
            ["Tell us why you're coming.", "Study, work, family, a graduate visa, or a company."],
            ["Receive your personalised relocation plan.", "A sequence, not a pile of links."],
          ].map(([title, body], index) => (
            <li key={title} className="rounded-[1.5rem] border border-border bg-card p-5">
              <p className="text-sm font-semibold text-primary">0{index + 1}</p>
              <h2 className="mt-2 text-xl font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
