"use client";

import { Loader2, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { changePendingEmail, latestVerificationMail, resendVerification, verificationPreview } from "@/lib/auth/client";
import { changeEmailSchema } from "@/lib/auth/schema";
import { Button } from "@/components/ui/button";
import { textFieldClass } from "@/components/auth/fields";

export function VerifyBanner({ email, onUpdated }: { email: string; onUpdated: () => Promise<void> }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"resend" | "change" | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [editing, setEditing] = useState(false);
  const [nextEmail, setNextEmail] = useState(email);
  const [previewHref, setPreviewHref] = useState<string | null>(null);

  useEffect(() => {
    setNextEmail(email);
    setPreviewHref(latestVerificationMail()?.href ?? verificationPreview()?.href ?? null);
  }, [email]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function resend() {
    setPending("resend");
    setError("");
    setMessage("");
    const result = await resendVerification(email);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setPreviewHref(latestVerificationMail()?.href ?? verificationPreview()?.href ?? null);
    setMessage("A new confirmation email is ready.");
    setCooldown(30);
  }

  async function changeEmail(event: React.FormEvent) {
    event.preventDefault();
    const parsed = changeEmailSchema.safeParse({ email: nextEmail });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setPending("change");
    setError("");
    const result = await changePendingEmail(parsed.data.email);
    setPending(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setEditing(false);
    setMessage("We sent a verification link to your new email address.");
    await onUpdated();
  }

  return (
    <section className="rounded-[1.75rem] border border-warning/40 bg-surface p-5 shadow-[0_16px_40px_-32px_rgba(16,35,58,0.7)] sm:p-6" aria-labelledby="verify-email-title">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-warning/15 text-warning">
          <Mail className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="verify-email-title" className="text-lg font-semibold">
            Verify your email
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            Your dashboard is open. Confirm <span className="font-semibold text-foreground">{email}</span> so we know this address is yours.
          </p>
        </div>
      </div>
      <ol className="mt-4 grid gap-2 text-sm leading-6 sm:grid-cols-3">
        <li className="rounded-2xl bg-card px-4 py-3">
          <span className="font-semibold">1. Open the confirmation</span>
          <p className="mt-1 text-muted">{previewHref ? "Use Open verification link on this page. The same message is emailed once delivery is connected." : "Look for an email from SettlingIN."}</p>
        </li>
        <li className="rounded-2xl bg-card px-4 py-3">
          <span className="font-semibold">2. Confirm the address</span>
          <p className="mt-1 text-muted">The link opens a page that says your email is verified.</p>
        </li>
        <li className="rounded-2xl bg-card px-4 py-3">
          <span className="font-semibold">3. Check spam</span>
          <p className="mt-1 text-muted">If it is missing, look in spam or send another email.</p>
        </li>
      </ol>
      {message ? <p className="mt-4 text-sm font-medium text-success">{message}</p> : null}
      {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button type="button" onClick={() => void resend()} disabled={pending !== null || cooldown > 0}>
          {pending === "resend" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setEditing((current) => !current)}>
          Change email address
        </Button>
        {previewHref ? (
          <Button type="button" variant="ghost" onClick={() => { window.location.href = previewHref; }}>
            Open verification link
          </Button>
        ) : null}
      </div>
      {editing ? (
        <form onSubmit={changeEmail} className="mt-4 max-w-md">
          <label htmlFor="dashboard-next-email" className="mb-2 block text-sm font-semibold">
            New email address
          </label>
          <input
            id="dashboard-next-email"
            type="email"
            autoComplete="email"
            value={nextEmail}
            onChange={(event) => setNextEmail(event.target.value)}
            className={textFieldClass("idle")}
          />
          <Button type="submit" className="mt-3" disabled={pending !== null}>
            {pending === "change" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Send to this email
          </Button>
        </form>
      ) : null}
    </section>
  );
}
