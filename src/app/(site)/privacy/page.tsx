import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Privacy policy",
  description: "How SettlingIN handles personal information for people settling in the UK and for partners.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Legal"
        title="Privacy policy"
        lead="This explains what we collect on this website, why, and the choices you have. It will be updated when the app opens accounts."
      />
      <article className="mx-auto max-w-3xl space-y-6 px-5 py-14 text-muted md:px-8">
        <p>SettlingIN is a UK relocation platform. This policy covers the marketing site: pages, guides, and the forms for contact, partnerships, newsletters and early access.</p>
        <h2 className="text-2xl font-semibold text-foreground">What we collect</h2>
        <p>If you write to us, we collect your name, email, the topic you choose, and the message you send. Partner requests also include a city, a role, and your confirmation that you may legally offer the service. Newsletter and early-access forms collect an email address and, for a plan, a city and a reason for coming.</p>
        <h2 className="text-2xl font-semibold text-foreground">Why</h2>
        <p>We use that information to reply, to review partner applications, and to tell you when the product opens. We do not sell personal information. We do not use it to make immigration decisions.</p>
        <h2 className="text-2xl font-semibold text-foreground">How long</h2>
        <p>Enquiry details are kept only as long as we need them to respond and to keep a record of that conversation, then deleted or anonymised. You can ask us to delete a marketing email by writing to hello@settlingin.uk.</p>
        <h2 className="text-2xl font-semibold text-foreground">Cookies</h2>
        <p>The site stores a theme preference in local storage so light or dark mode survives a refresh. We do not run advertising trackers on this site.</p>
        <h2 className="text-2xl font-semibold text-foreground">Your rights</h2>
        <p>If UK data protection law applies to you, you can ask for a copy of your information, a correction, or deletion. Email hello@settlingin.uk. You can also complain to the Information Commissioner’s Office.</p>
        <p className="text-sm">Last updated 26 November 2026. Company registration details will be added when the office is registered.</p>
      </article>
    </>
  );
}
