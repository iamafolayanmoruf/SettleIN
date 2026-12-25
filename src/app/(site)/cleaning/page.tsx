import type { Metadata } from "next";
import { CleaningBookingForm } from "@/components/cleaning/booking-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Cleaning Services",
  description: "Find trusted cleaners near you and book inside SettlingIN.",
  path: "/cleaning",
});

export default function CleaningPage() {
  return (
    <>
      <header className="border-b border-border bg-background px-5 pt-16 pb-14 text-center md:px-8 md:pt-24">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold text-primary">Cleaning Services</p>
          <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.045em] text-balance md:text-5xl">Find Trusted Cleaners Near You</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted">Book professional and reliable cleaners in your local area. Simply tell us where you need the service and we&apos;ll show you available cleaners nearby.</p>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-muted">If we don&apos;t currently have cleaners in your area, our team will help you find one.</p>
        </div>
      </header>
      <CleaningBookingForm />
    </>
  );
}
