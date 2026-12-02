import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Download SettlingIN",
  description: "The SettlingIN apps for iPhone and Android are on the way. Start your settlement plan on the web today.",
  path: "/download",
});

export default function DownloadPage() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-20 text-center md:py-28">
      <p className="text-sm font-semibold text-primary">Mobile apps</p>
      <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] md:text-6xl">The apps are on the way.</h1>
      <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-muted">iPhone and Android builds are not in the stores yet. You can start the plan, book an airport pickup, and use the dashboard on the web now.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/create-account" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Create account</Link>
        <Link href="/get-started" className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">Build my plan</Link>
      </div>
    </section>
  );
}
