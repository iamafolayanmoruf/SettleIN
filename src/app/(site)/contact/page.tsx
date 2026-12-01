import type { Metadata } from "next";
import { ContactForm } from "@/components/marketing/forms";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Talk to SettlingIN about settling in the UK, partnerships, press or support.",
  path: "/contact",
});

const faqs = [
  ["How fast do you reply?", "Within one working day for messages sent on a weekday."],
  ["Can you check my visa?", "No. We introduce regulated advisers. We do not assess applications."],
  ["Where are you based?", "London. The street address is published with our registered office."],
];

export default function ContactPage() {
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title="Tell us what you are trying to sort out."
        lead="Newcomers, partners and press all come through here. If it is an emergency, use 999 or 111 first."
      />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 lg:grid-cols-2">
        <ContactForm />
        <div className="grid gap-4">
          <div className="rounded-[1.5rem] border border-border bg-card p-6">
            <h2 className="text-lg font-semibold">Email</h2>
            <a className="mt-2 inline-block text-primary" href="mailto:hello@settlingin.uk">
              hello@settlingin.uk
            </a>
            <h2 className="mt-6 text-lg font-semibold">Phone</h2>
            <p className="mt-2 text-muted">020 7946 0123</p>
            <p className="mt-1 text-xs text-muted">Example line for this preview. The live number is published at launch.</p>
            <h2 className="mt-6 text-lg font-semibold">Office</h2>
            <p className="mt-2 text-muted">London, United Kingdom. Street address to follow with the registered office.</p>
          </div>
          <div className="relative min-h-56 overflow-hidden rounded-[1.5rem] border border-border bg-[radial-gradient(circle_at_30%_40%,#dbeafe,transparent_40%),linear-gradient(#e2e8f0_1px,transparent_1px),linear-gradient(90deg,#e2e8f0_1px,transparent_1px)] bg-[size:auto,28px_28px,28px_28px] dark:bg-[radial-gradient(circle_at_30%_40%,#1e3a8a,transparent_42%),linear-gradient(#334155_1px,transparent_1px),linear-gradient(90deg,#334155_1px,transparent_1px)]">
            <div className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center">
              <span className="rounded-full bg-primary px-3 py-1 text-sm font-semibold text-white">London</span>
            </div>
            <p className="absolute bottom-4 left-4 right-4 text-sm text-muted">Map placeholder. The interactive pin appears with the office address.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold">Quick answers</h2>
            <ul className="mt-3 grid gap-3">
              {faqs.map(([question, answer]) => (
                <li key={question}>
                  <p className="font-medium">{question}</p>
                  <p className="text-sm text-muted">{answer}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
