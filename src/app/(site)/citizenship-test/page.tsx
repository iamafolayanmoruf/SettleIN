import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Service unavailable",
  description: "UK Citizenship and Life in the UK Test Preparation is no longer offered.",
  path: "/citizenship-test",
});

export default function CitizenshipTestPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-3xl font-semibold tracking-[-0.04em]">This service is no longer offered</h1>
      <p className="mt-3 text-sm leading-6 text-muted">UK Citizenship and Life in the UK Test Preparation has been removed. Existing requests stay in My Requests.</p>
      <Link href="/dashboard" className="mt-6 inline-flex text-sm font-semibold text-primary">Back to dashboard</Link>
    </div>
  );
}
