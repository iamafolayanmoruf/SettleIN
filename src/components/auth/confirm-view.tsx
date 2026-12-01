"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { completeVerification } from "@/lib/auth/client";

export function ConfirmView() {
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancel = false;
    void completeVerification(window.location.href).then((result) => {
      if (cancel) return;
      if (result.ok) {
        router.replace("/dashboard");
        return;
      }
      setError(result.message);
    });
    return () => {
      cancel = true;
    };
  }, [router]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-5 text-center">
      {error ? (
        <>
          <h1 className="text-3xl font-semibold tracking-tight">We could not verify that link</h1>
          <p className="mt-3 text-muted">{error}</p>
          <Link href="/verify-email" className="mt-6 font-semibold text-primary">
            Request another email
          </Link>
        </>
      ) : (
        <>
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <h1 className="mt-6 text-3xl font-semibold tracking-tight">Activating your account</h1>
          <p className="mt-3 text-muted">You will land on your dashboard in a moment.</p>
        </>
      )}
    </div>
  );
}
