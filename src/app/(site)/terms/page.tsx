import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Terms",
  description: "The terms for using the SettlingIN website, guides and business introductions.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Legal"
        title="Terms of use"
        lead="Please read these before you rely on a guide or ask to join as a business."
      />
      <article className="mx-auto max-w-3xl space-y-6 px-5 py-14 text-muted md:px-8">
        <p>The SettlingIN website gives general information about settling in the United Kingdom and a way to contact us. Using the site means you accept these terms.</p>
        <h2 className="text-2xl font-semibold text-foreground">Not advice</h2>
        <p>Guides, the sample assistant and help-centre answers are general. They are not immigration advice, tax advice, legal advice or a decision about your visa. Rules change. Check GOV.UK, the NHS, HMRC, or a regulated adviser for your own situation.</p>
        <h2 className="text-2xl font-semibold text-foreground">Business</h2>
        <p>Illustrative earnings are not offers or guarantees. A business request is an application, not a listing. We can refuse or remove a profile. Contracts for a booking, once the marketplace is live, will be between you and the business unless we say otherwise.</p>
        <h2 className="text-2xl font-semibold text-foreground">Accounts</h2>
        <p>App accounts are not open on this website yet. Do not send passwords through the contact form. We will not ask for one by email.</p>
        <h2 className="text-2xl font-semibold text-foreground">Acceptable use</h2>
        <p>Do not misuse the forms, scrape the site in a way that degrades it, or present SettlingIN as a government service. We may suspend access that breaks these terms.</p>
        <h2 className="text-2xl font-semibold text-foreground">Liability</h2>
        <p>The site is provided in good faith. We are not liable for decisions you make solely from a general guide, or for the acts of a third party. Nothing here limits liability that UK law does not allow us to limit.</p>
        <p className="text-sm">These terms are governed by the laws of England and Wales. Last updated 26 November 2026.</p>
      </article>
    </>
  );
}
