import type { Metadata } from "next";
import { partnerRoles } from "@/content/site";
import { PartnerForm } from "@/components/marketing/forms";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Become a partner",
  description: "Earn by helping newcomers settle in the UK. Drivers, tutors, recruiters, lawyers, accountants, cleaners and movers.",
  path: "/partner",
});

export default function PartnerPage() {
  return (
    <>
      <PageHeader
        eyebrow="Partners"
        title="Your work, in front of people who just arrived."
        lead="SettlingIN sends you bookings from newcomers who already know what they need. You keep your rate. We review who is allowed on the platform."
      />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-sm text-muted">Ranges are illustrations from typical UK freelance rates, not a promise of earnings.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {partnerRoles.map((role) => (
              <li key={role.title} className="rounded-[1.5rem] border border-border bg-card p-5">
                <h2 className="text-lg font-semibold">{role.title}</h2>
                <p className="mt-2 text-sm font-semibold text-primary">{role.earn}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{role.body}</p>
              </li>
            ))}
          </ul>
        </div>
        <PartnerForm />
      </div>
    </>
  );
}
