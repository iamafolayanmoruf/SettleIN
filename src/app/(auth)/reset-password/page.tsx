"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/auth/shell";
import { PasswordField } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { completePasswordReset, hasSignedInSession, signOut } from "@/lib/auth/client";
import { getSupabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState<"checking" | "ready" | "missing">("checking");
  const [tokenHash, setTokenHash] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSupabase();
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const nextToken = params.get("token_hash") || (hash.get("type") === "recovery" ? hash.get("token_hash") : null);
    const nextCode = params.get("code");
    const recoverySession = hash.get("type") === "recovery" && Boolean(hash.get("access_token"));
    setTokenHash(nextToken);
    setCode(nextCode);
    if (window.location.search || window.location.hash) window.history.replaceState({}, "", window.location.pathname);
    if (nextToken || nextCode || recoverySession) {
      setSession("ready");
      return () => {
        active = false;
      };
    }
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
    const result = await completePasswordReset({ password, tokenHash, code });
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    await signOut();
    window.location.assign("/login?reset=1");
  }

  const mismatch = confirm.length > 0 && password !== confirm;

  return (
    <AuthShell title="Choose a new password" lead="Enter the new password twice. Change password saves it and brings you back to sign in.">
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
            <PasswordField id="reset-confirm" label="Confirm password" autoComplete="new-password" value={confirm} error={mismatch ? "The two passwords do not match." : undefined} onChange={setConfirm} onBlur={() => undefined} />
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button type="submit" disabled={pending || password.length < 8 || password !== confirm}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {pending ? "Saving…" : "Change password"}
            </Button>
          </>
        ) : null}
      </form>
    </AuthShell>
  );
}
