"use client";

import { Check } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";

export function ReceivedView() {
  const search = useSearchParams();
  const id = search.get("id");

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-20 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-accent text-accent-foreground">
        <Check className="h-8 w-8" aria-hidden="true" />
      </span>
      <h1 className="mt-6 text-4xl font-semibold tracking-[-0.04em]">Request received</h1>
      <p className="mt-4 text-lg leading-8 text-muted">
        Thank you for submitting your accommodation request. Our trusted accommodation partners and letting agencies will review your requirements and contact you with suitable property options.
      </p>
      {id ? <p className="mt-4 text-sm font-semibold">Request {id}</p> : null}
      <p className="mt-3 text-sm leading-6 text-muted">You can track the progress of your request from your dashboard.</p>
      <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
        <ButtonLink href="/dashboard/accommodation">View Dashboard</ButtonLink>
        <ButtonLink href="/accommodation" variant="secondary">Submit Another Request</ButtonLink>
      </div>
    </div>
  );
}
