import Link from "next/link";
import { SiteFooter } from "@/components/marketing/footer";
import { SiteHeader } from "@/components/marketing/header";

export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main id="main" className="flex flex-1 items-center px-5 py-32">
        <div className="mx-auto max-w-xl">
          <p className="text-sm font-semibold text-primary">404</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-6xl">This page has not landed.</h1>
          <p className="mt-4 text-lg text-muted">The link may be old. The guides, the services and the plan are still here.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
              Back home
            </Link>
            <Link href="/help" className="inline-flex min-h-12 items-center rounded-full border border-border px-5 text-sm font-semibold">
              Help centre
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
