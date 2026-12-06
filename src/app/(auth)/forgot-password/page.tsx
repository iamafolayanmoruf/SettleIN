"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AuthShell } from "@/components/auth/shell";
import { Button } from "@/components/ui/button";
import { sendPasswordReset } from "@/lib/auth/client";

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}

function ForgotPasswordForm() {
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(search.get("error") ?? "");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setMessage("");
    const result = await sendPasswordReset(email);
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setMessage("If that account exists, a reset link is on its way. Open the email, choose a new password, and confirm it.");
  }

  return (
    <AuthShell title="Reset your password" lead="We will email a link that brings you back to choose a new password.">
      <form onSubmit={onSubmit} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">Forgot password</h2>
        <label className="grid gap-2 text-sm font-medium">
          Email address
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="min-h-14 rounded-2xl border border-border bg-background px-4" />
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        {message ? <p className="text-sm font-medium text-success">{message}</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Sending…" : "Send reset link"}
        </Button>
        <Link href="/login" className="text-center text-sm font-semibold text-primary">Back to sign in</Link>
      </form>
    </AuthShell>
  );
}
