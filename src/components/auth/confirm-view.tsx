"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { completeVerification } from "@/lib/auth/client";
import { ButtonLink } from "@/components/ui/button";

export function ConfirmView() {
  const [status, setStatus] = useState<"working" | "done" | "error">("working");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void completeVerification(window.location.href).then((result) => {
      if (!active) return;
      if (result.ok) {
        setEmail(result.email || "");
        setStatus("done");
        return;
      }
      setError(result.message);
      setStatus("error");
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-5 text-center">
      {status === "done" ? (
        <>
          <p className="text-sm font-semibold text-primary">Email confirmed</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight">Your email is verified.</h1>
          <p className="mt-3 text-muted">
            {email ? `${email} is confirmed.` : "This address is confirmed."} You can use SettlingIN with this email.
          </p>
          <ButtonLink href="/dashboard" className="mt-8">
            Go to my dashboard
          </ButtonLink>
        </>
      ) : null}
      {status === "error" ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">We could not verify that link</h1>
          <p className="mt-3 text-muted">{error}</p>
          <Link href="/verify-email" className="mt-6 font-semibold text-primary">
            Request another email
          </Link>
        </>
      ) : null}
      {status === "working" ? (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">Confirming your email</h1>
          <p className="mt-3 text-muted">This only takes a moment.</p>
        </>
      ) : null}
    </div>
  );
}
