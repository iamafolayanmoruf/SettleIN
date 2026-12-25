import type { Metadata } from "next";
import { AssistanceRequestForm } from "@/components/assistance/request-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Personal Assistant",
  description: "Find a Personal Assistant in your local area, or request one if none are available.",
  path: "/assistance",
});

export default function AssistancePage() {
  return (
    <>
      <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-primary">Personal Assistant</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] text-balance md:text-5xl">Find a Personal Assistant near you</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">Tell us your city, address, preferred date, phone number, and the help you need. We will search for available Personal Assistants in your area.</p>
        </div>
      </header>
      <AssistanceRequestForm />
    </>
  );
}
