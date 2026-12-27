"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Logo } from "@/components/marketing/logo";
import { ThemeToggle } from "@/components/marketing/theme";
import { Button, ButtonLink } from "@/components/ui/button";
import { changePendingEmail, currentAccount, currentSessionIsSocial, pendingEmail, resendVerification } from "@/lib/auth/client";
import { useSearchParams } from "next/navigation";
import { changeEmailSchema } from "@/lib/auth/schema";
import { EmailArtwork } from "./artwork";
import { EmailConfirmed } from "./email-confirmed";
import { FieldLabel, textFieldClass } from "./fields";

export function VerifyEmailView() {
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [nextEmail, setNextEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"resend" | "change" | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [confirmedNext, setConfirmedNext] = useState<string | null>(null);
  const search = useSearchParams();

  useEffect(() => {
    let stopped = false;
    async function look() {
      const account = await currentAccount();
      if (stopped || !account?.emailVerified) return;
      if (await currentSessionIsSocial()) {
        window.location.assign("/dashboard");
        return;
      }
      setConfirmedNext("/login?confirmed=1");
    }
    void look();
    const timer = window.setInterval(() => void look(), 2000);
    window.addEventListener("focus", look);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", look);
    };
  }, [search]);

  useEffect(() => {
    const current = pendingEmail();
    setEmail(current);
    setNextEmail(current);
    const problem = search.get("error");
    if (problem) setError(problem);
  }, [search]);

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
    setMessage("A new confirmation email is on its way.");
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
    setEmail(parsed.data.email);
    setEditing(false);
    setMessage("We sent a confirmation link to your new email address.");
  }

  if (confirmedNext) return <EmailConfirmed />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-6">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
        <EmailArtwork />
        <h1 className="mt-6 text-4xl font-semibold tracking-[-0.04em] text-balance">Verify your email address</h1>
        <p className="mt-4 max-w-md text-lg leading-8 text-muted">
          We&apos;ve sent a verification link to{" "}
          <span className="font-semibold text-foreground">{email || "your email address"}</span>. Please click the link in your inbox to
          activate your SettlingIN account.
        </p>
        <p className="mt-4 max-w-md text-sm leading-6 text-muted">
          Open the email and tap Confirm. You will see that the address is confirmed, then the sign-in page, where you enter this email and your password. If the message is missing, check spam or send it again.
        </p>
        {message ? (
          <p role="status" className="mt-4 text-sm font-medium text-success">
            {message}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="mt-4 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="mt-8 flex w-full max-w-sm flex-col gap-3">
          <Button type="button" className="w-full" onClick={() => void resend()} disabled={pending !== null || cooldown > 0}>
            {pending === "resend" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {cooldown > 0 ? `Resend email in ${cooldown}s` : "Resend email"}
          </Button>
          <Button type="button" variant="secondary" className="w-full" onClick={() => setEditing((current) => !current)}>
            Change email address
          </Button>
          <ButtonLink href="/login" variant="ghost" className="w-full">
            Back to login
          </ButtonLink>
        </div>
        {editing ? (
          <form onSubmit={changeEmail} className="mt-6 w-full max-w-sm text-left">
            <FieldLabel htmlFor="next-email">New email address</FieldLabel>
            <input
              id="next-email"
              type="email"
              autoComplete="email"
              value={nextEmail}
              onChange={(event) => setNextEmail(event.target.value)}
              className={textFieldClass("idle")}
            />
            <Button type="submit" className="mt-3 w-full" disabled={pending !== null}>
              {pending === "change" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Send to this email
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
