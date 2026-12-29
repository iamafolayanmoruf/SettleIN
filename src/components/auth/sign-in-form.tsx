"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { currentAccount, rememberReturnPath, signIn, signInWithSocial, signOut } from "@/lib/auth/client";
import { safeReturnPath } from "@/lib/auth/return-path";
import { fieldErrors, signInSchema } from "@/lib/auth/schema";
import { FieldLabel, FieldMessage, PasswordField, textFieldClass } from "./fields";
import { Mark, SocialSignIn } from "./social";

export function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const requested = safeReturnPath(search.get("next"));
  const next = requested?.startsWith("/dashboard") ? requested : "/dashboard";
  const justConfirmed = search.get("confirmed") === "1";
  const justReset = search.get("reset") === "1";
  const justDeleted = search.get("deleted") === "1";
  const googleReturn = search.get("google") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    rememberReturnPath(search.get("next"));
    if (justConfirmed || justDeleted || justReset) {
      void signOut();
      return;
    }
    void currentAccount().then(async (account) => {
      if (!account?.emailVerified) return;
      const claim = await fetch("/api/admin/claim", { method: "POST" });
      if (claim.ok) {
        window.location.assign("/admin");
        return;
      }
      router.replace(next);
    });
  }, [googleReturn, justConfirmed, justDeleted, justReset, next, router, search]);

  useEffect(() => {
    if (!googleReturn || justConfirmed || justDeleted || justReset) return;
    setGooglePending(true);
    void signInWithSocial("google", "login").then((result) => {
      if (!result.ok) {
        setGooglePending(false);
        setFormError(result.message);
      }
    });
  }, [googleReturn, justConfirmed, justDeleted, justReset]);

  const parsed = signInSchema.safeParse({ email, password });
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  const show = (name: "email" | "password") => (touched[name] || submitted ? errors[name] : undefined);

  async function continueWithGoogle() {
    setGooglePending(true);
    setFormError("");
    const result = await signInWithSocial("google", "login");
    if (!result.ok) {
      setGooglePending(false);
      setFormError(result.message);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!parsed.success) return;
    setPending(true);
    const result = await signIn(email, password);
    setPending(false);
    if (!result.ok) {
      if (result.code === "unverified") {
        router.push(next === "/dashboard" ? "/verify-email" : `/verify-email?next=${encodeURIComponent(next)}`);
        return;
      }
      setFormError(result.message);
      return;
    }
    rememberReturnPath(null);
    const claim = await fetch("/api/admin/claim", { method: "POST" });
    if (claim.ok) {
      window.location.assign("/admin");
      return;
    }
    router.push(next);
  }

  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-[0_24px_70px_-36px_rgba(16,35,58,0.45)] sm:p-8">
      <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">Welcome back</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Sign in to continue your settlement plan.</p>
      {justConfirmed ? <p className="mt-4 rounded-2xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">Your email is confirmed and your account is approved. Sign in with your email and password.</p> : null}
      {justReset ? <p className="mt-4 rounded-2xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">Your password is updated. Sign in with your email and the new password.</p> : null}
      {search.get("error") === "google" ? <p className="mt-4 rounded-2xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">Google sign-in did not finish. Click Google again on this page.</p> : null}
      {search.get("error") && search.get("error") !== "google" ? <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm leading-6 text-danger">{search.get("error")}</p> : null}
      {justDeleted ? <p className="mt-4 rounded-2xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">Your account has been deleted, along with the profile, documents, and requests stored for it.</p> : null}
      {search.get("suspended") === "1" ? <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm leading-6 text-danger">This account is suspended.</p> : null}
      <div className="mt-8 grid gap-3">
        <p className="text-sm leading-6 text-muted">If you created your account with Google, sign in with Google. You do not need a password.</p>
        <button
          type="button"
          disabled={googlePending || pending}
          onClick={() => void continueWithGoogle()}
          className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-4 text-base font-semibold transition hover:-translate-y-0.5 hover:bg-card disabled:opacity-60"
        >
          {googlePending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mark id="google" />}
          {googlePending ? "Opening Google" : "Sign in with Google"}
        </button>
      </div>
      <form className="mt-8 grid gap-5" onSubmit={onSubmit} noValidate>
        <div>
          <FieldLabel htmlFor="sign-in-email">Email address</FieldLabel>
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            value={email}
            aria-invalid={Boolean(show("email"))}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            onChange={(event) => {
              setEmail(event.target.value);
              setFormError("");
            }}
            className={textFieldClass(show("email") ? "error" : touched.email && !errors.email ? "success" : "idle")}
          />
          <FieldMessage id="sign-in-email-message" error={show("email")} success={touched.email && !errors.email ? "Valid email" : undefined} />
        </div>
        <PasswordField
          id="sign-in-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          error={show("password")}
          onBlur={() => setTouched((current) => ({ ...current, password: true }))}
          onChange={(value) => {
            setPassword(value);
            setFormError("");
          }}
        />
        <p className="text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-primary">
            Forgot password?
          </Link>
        </p>
        {formError ? (
          <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        ) : null}
        <Button type="submit" className="min-h-14 w-full text-base" disabled={pending || googlePending || !parsed.success}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Signing in" : "Sign in"}
        </Button>
      </form>
      <SocialSignIn hideGoogle />
      <p className="mt-6 text-center text-sm text-muted">
        New to SettlingIN?{" "}
        <Link href={next === "/dashboard" ? "/create-account" : `/create-account?next=${encodeURIComponent(next)}`} className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </div>
  );
}
