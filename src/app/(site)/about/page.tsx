import type { Metadata } from "next";
import { team, values } from "@/content/site";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "About",
  description: "SettlingIN exists to help every legal newcomer settle confidently, safely and faster in the United Kingdom.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="A calmer way to start a life in the UK."
        lead="People were already doing this work — across forums, WhatsApp groups, university offices and expensive agents. SettlingIN puts the trusted parts in one product."
      />
      <article className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-5 text-lg leading-8 text-muted">
            <p>
              The first month in Britain is a sequence of systems that assume you already know them. Banks want an address. Landlords want a bank. Employers want a share code. The GP wants you registered before you are ill. None of that is mysterious once it is in order. It is exhausting when it is not.
            </p>
            <p>
              SettlingIN is a relocation platform for international students, skilled workers, healthcare workers, tourists, graduate visa holders, families, entrepreneurs, and every other person arriving legally. Instead of searching hundreds of websites, you get a plan and a way to book people who have been checked.
            </p>
            <p>
              We are not the Home Office, the NHS, or a law firm. When a rule is official, we link it. When a question is about your case, we introduce a regulated partner rather than inventing an answer.
            </p>
          </div>
          <aside className="rounded-[1.75rem] bg-ink p-8 text-white">
            <p className="text-sm font-semibold text-sky">Our promise</p>
            <p className="mt-4 text-2xl font-semibold tracking-tight">We will not sell you fear. We will show the source. We will only introduce partners we have checked.</p>
          </aside>
        </div>
        <section className="mt-16 grid gap-4 md:grid-cols-2">
          <div className="rounded-[1.5rem] border border-border p-6">
            <h2 className="text-2xl font-semibold">Mission</h2>
            <p className="mt-3 text-muted">Help every newcomer settle confidently, safely and comfortably in the United Kingdom. Remove confusion. Reduce stress. Save time. Connect people with trusted services.</p>
          </div>
          <div className="rounded-[1.5rem] border border-border p-6">
            <h2 className="text-2xl font-semibold">Vision</h2>
            <p className="mt-3 text-muted">The first week in Britain should feel designed, not improvised — for the person arriving and for the people who help them.</p>
          </div>
        </section>
        <section className="mt-16">
          <h2 className="text-3xl font-semibold tracking-tight">Core values</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {values.map((value) => (
              <li key={value.title} className="rounded-[1.5rem] bg-card p-6">
                <h3 className="text-lg font-semibold">{value.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{value.body}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-16">
          <h2 className="text-3xl font-semibold tracking-tight">Meet the team</h2>
          <p className="mt-3 max-w-2xl text-muted">Portraits and names publish with our public launch. These are the seats the company is built around.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((person) => (
              <li key={person.role} className="rounded-[1.5rem] border border-border p-5">
                <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
                  {person.role.slice(0, 1)}
                </div>
                <h3 className="mt-4 font-semibold">{person.role}</h3>
                <p className="mt-2 text-sm text-muted">{person.focus}</p>
              </li>
            ))}
          </ul>
        </section>
      </article>
    </>
  );
}
