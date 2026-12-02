"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { currentAccount, signIn } from "@/lib/auth/client";
import { fieldErrors, signInSchema } from "@/lib/auth/schema";
import { FieldLabel, FieldMessage, PasswordField, textFieldClass } from "./fields";
import { SocialSignIn } from "./social";

export function SignInForm() {
  const router = useRouter();
  const search = useSearchParams();
  const next = search.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    void currentAccount().then((account) => {
      if (account) router.replace("/dashboard");
    });
  }, [router]);

  const parsed = signInSchema.safeParse({ email, password });
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  const show = (name: "email" | "password") => (touched[name] || submitted ? errors[name] : undefined);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!parsed.success) return;
    setPending(true);
    const result = await signIn(email, password);
    setPending(false);
    if (!result.ok) {
      if (result.code === "unverified") {
        router.push("/verify-email");
        return;
      }
      setFormError(result.message);
      return;
    }
    const destination = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
    router.push(destination);
  }

  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-[0_24px_70px_-36px_rgba(16,35,58,0.45)] sm:p-8">
      <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">Welcome back</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Sign in to continue your settlement plan.</p>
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
        <Button type="submit" className="min-h-14 w-full text-base" disabled={!parsed.success || pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Signing in" : "Sign in"}
        </Button>
      </form>
      <SocialSignIn />
      <p className="mt-6 text-center text-sm text-muted">
        New to SettlingIN?{" "}
        <Link href="/create-account" className="font-semibold text-primary">
          Create an account
        </Link>
      </p>
    </div>
  );
}
