import type { Metadata } from "next";
import Link from "next/link";
import { rolesOpen } from "@/content/site";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Careers",
  description: "Build SettlingIN with the team designing how newcomers settle in the United Kingdom.",
  path: "/careers",
});

export default function CareersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Careers"
        title="Help someone land well."
        lead="We are hiring the people who will design the plan, check the partners, and keep the guidance honest. Names of open roles publish as we grow. The work is already clear."
      />
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <ul className="grid gap-4 md:grid-cols-2">
          {rolesOpen.map((role) => (
            <li key={role.title} className="rounded-[1.75rem] border border-border bg-card p-6">
              <h2 className="text-2xl font-semibold tracking-tight">{role.title}</h2>
              <p className="mt-3 text-muted">{role.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-lg text-muted">
          Send a short note and the work you are proud of.{" "}
          <Link href="/contact" className="font-semibold text-primary">
            Contact the team
          </Link>
          .
        </p>
      </div>
    </>
  );
}
