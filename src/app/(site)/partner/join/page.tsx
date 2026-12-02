import type { Metadata } from "next";
import Link from "next/link";
import { partnerRoles } from "@/content/site";
import { PartnerForm } from "@/components/marketing/forms";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Partner",
  description: "Apply to join SettlingIN as a driver, tutor, assistant, recruiter or regulated firm helping newcomers settle in the UK.",
  path: "/partner/join",
});

export default function PartnerJoinPage() {
  return (
    <>
      <header className="px-5 pt-16 pb-6 text-center md:pt-24">
        <p className="text-sm font-semibold text-muted">Partner</p>
        <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-extrabold uppercase leading-[0.95] tracking-[-0.045em] sm:text-6xl">
          Become a partner
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-muted">
          Tell us the work you do and the city you cover. We review every application before a profile can appear.
        </p>
        <Link href="/create-account?type=partner" className="mt-6 inline-flex text-sm font-semibold text-primary">
          Create a partner account
        </Link>
      </header>

      <section className="px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="text-3xl font-extrabold uppercase leading-[0.95] tracking-[-0.04em]">Who can apply</h2>
            <p className="mt-4 max-w-md text-base leading-7 text-muted">
              Independent people and registered firms. If the work is regulated, you stay on your own register.
            </p>
            <ul className="mt-8 grid gap-3">
              {partnerRoles.map((role) => (
                <li key={role.title} className="rounded-2xl border border-border px-4 py-3">
                  <p className="font-semibold">{role.title}</p>
                  <p className="mt-1 text-sm leading-6 text-muted">{role.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <PartnerForm />
        </div>
      </section>
    </>
  );
}
