"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth/shell";
import { PasswordField } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { hasSignedInSession, signOut, updatePassword } from "@/lib/auth/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState<"checking" | "ready" | "missing">("checking");

  useEffect(() => {
    let active = true;
    void hasSignedInSession().then((signedIn) => {
      if (active) setSession(signedIn ? "ready" : "missing");
    });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setPending(true);
    setError("");
    const result = await updatePassword(password);
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    await signOut();
    window.location.assign("/login?reset=1");
  }

  return (
    <AuthShell title="Choose a new password" lead="Use at least 8 characters. After you save it, sign in with the new password.">
      <form onSubmit={onSubmit} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">New password</h2>
        {session === "checking" ? <p className="text-sm text-muted">Checking your reset link…</p> : null}
        {session === "missing" ? (
          <div className="grid gap-3">
            <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm leading-6 text-danger">This reset link has expired or was already used. Request a new one.</p>
            <Link href="/forgot-password" className="text-sm font-semibold text-primary">Request a new link</Link>
          </div>
        ) : null}
        {session === "ready" ? (
          <>
            <PasswordField id="reset-password" label="New password" autoComplete="new-password" value={password} onChange={setPassword} onBlur={() => undefined} showStrength />
            <PasswordField id="reset-confirm" label="Confirm password" autoComplete="new-password" value={confirm} error={confirm && password !== confirm ? "The two passwords do not match." : undefined} onChange={setConfirm} onBlur={() => undefined} />
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button type="submit" disabled={pending || password.length < 8 || password !== confirm}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {pending ? "Saving…" : "Save password"}
            </Button>
          </>
        ) : null}
      </form>
    </AuthShell>
  );
}
