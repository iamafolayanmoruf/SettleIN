"use client";

import Link from "next/link";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-5 py-20">
      <p className="text-sm font-semibold text-primary">Something went wrong</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">This page did not finish loading.</h1>
      <p className="mt-3 text-muted">The rest of SettlingIN is still available. Try the page again, or open help if it keeps failing.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Try again</button>
        <Link href="/help" className="inline-flex min-h-12 items-center rounded-full border border-border px-5 text-sm font-semibold">Help centre</Link>
      </div>
    </main>
  );
}
