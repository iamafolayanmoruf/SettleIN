import type { Metadata } from "next";
import { ItSupportRequestForm } from "@/components/it-support/request-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Remote IT Support & Device Assistance",
  description: "Request remote help with a laptop, desktop, MacBook, phone, or tablet. £20.00 per support session.",
  path: "/remote-it-support",
});

export default function RemoteItSupportPage() {
  return (
    <>
      <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-primary">Remote IT Support</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] text-balance md:text-5xl">Remote IT Support & Device Assistance</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">Need help with your laptop, desktop, MacBook, phone or tablet? Whether your device is running slowly, you need software installed, require help setting up your computer, need training on how to use an application, or need assistance solving a technical issue, our experienced IT Support Team is here to help remotely.</p>
          <a href="#request" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Request Remote Support</a>
        </div>
      </header>
      <ItSupportRequestForm />
    </>
  );
}
