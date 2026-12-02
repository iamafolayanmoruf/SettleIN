"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell } from "@/components/auth/shell";
import { Button } from "@/components/ui/button";
import { updatePassword } from "@/lib/auth/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    const result = await updatePassword(password);
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.push("/dashboard");
  }

  return (
    <AuthShell title="Choose a new password" lead="Use at least 8 characters. You will go straight to your dashboard.">
      <form onSubmit={onSubmit} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6 sm:p-8">
        <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">New password</h2>
        <label className="grid gap-2 text-sm font-medium">
          New password
          <input type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="min-h-14 rounded-2xl border border-border bg-background px-4" />
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" disabled={pending || password.length < 8}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {pending ? "Saving…" : "Save password"}
        </Button>
      </form>
    </AuthShell>
  );
}
