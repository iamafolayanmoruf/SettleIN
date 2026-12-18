"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { createAccount, currentAccount, rememberReturnPath } from "@/lib/auth/client";
import { safeReturnPath } from "@/lib/auth/return-path";
import { detectCountryIso } from "@/lib/auth/countries";
import { fieldErrors, registerSchema, type RegisterInput } from "@/lib/auth/schema";
import { partnerCategories } from "@/lib/partner/model";
import { FieldLabel, FieldMessage, PasswordField, PhoneField, textFieldClass } from "./fields";
import { SocialSignIn } from "./social";

const empty: RegisterInput = {
  firstName: "",
  otherName: "",
  lastName: "",
  email: "",
  countryIso: "GB",
  phone: "",
  password: "",
  confirmPassword: "",
  terms: false,
  marketing: false,
};

export function RegisterForm() {
  const router = useRouter();
  const search = useSearchParams();
  const returnTo = safeReturnPath(search.get("next"));
  const [accountType, setAccountType] = useState<"individual" | "partner">(search.get("type") === "partner" ? "partner" : "individual");
  const [partnerRole, setPartnerRole] = useState("airport_driver");
  const [values, setValues] = useState<RegisterInput>(empty);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [pending, setPending] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    rememberReturnPath(returnTo);
    setValues((current) => ({ ...current, countryIso: detectCountryIso() }));
    void currentAccount().then((account) => {
      if (account?.emailVerified) router.replace(returnTo ?? "/dashboard");
    });
  }, [returnTo, router]);

  const parsed = registerSchema.safeParse(values);
  const errors = parsed.success ? {} : fieldErrors(parsed.error);
  const visible = (name: keyof RegisterInput) => (touched[name] || submitted ? errors[name] : undefined);
  const success = (name: keyof RegisterInput, text: string) => (touched[name] && !errors[name] && String(values[name] ?? "").length > 0 ? text : undefined);

  function set<K extends keyof RegisterInput>(key: K, value: RegisterInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFormError("");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    const result = registerSchema.safeParse(values);
    if (!result.success) return;
    if (accountType === "partner" && !partnerRole) {
      setFormError("Choose the service you want to provide.");
      return;
    }
    setPending(true);
    const created = await createAccount(result.data, { accountType, partnerRole, returnTo });
    setPending(false);
    if (!created.ok) {
      setFormError(created.message);
      return;
    }
    const afterVerify = returnTo ? `/verify-email?next=${encodeURIComponent(returnTo)}` : "/verify-email";
    if (!created.verified) {
      router.push(afterVerify);
      return;
    }
    rememberReturnPath(null);
    router.push(accountType === "partner" ? "/dashboard" : (returnTo ?? "/get-started"));
  }

  return (
    <div className="rounded-[1.75rem] border border-border bg-surface p-6 shadow-[0_24px_70px_-36px_rgba(16,35,58,0.45)] sm:p-8">
      <p className="text-sm font-semibold text-primary lg:hidden">Create account</p>
      <h2 className="font-heading text-3xl font-semibold tracking-[-0.04em]">Create your account</h2>
      <p className="mt-2 text-sm leading-6 text-muted">
        It takes less than a minute. We email you a link to verify your address. Partners choose a service now, then complete verification before the dashboard opens.
      </p>
      {search.get("notice") === "google" ? (
        <p className="mt-4 rounded-2xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">
          This Google account does not have a SettlingIN account yet. Create an account below, then you can sign in with Google.
        </p>
      ) : null}
      <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-card p-1" role="radiogroup" aria-label="Account type">
        {(
          [
            ["individual", "I'm settling in"],
            ["partner", "Become a Partner"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={accountType === value}
            onClick={() => setAccountType(value)}
            className={`min-h-11 rounded-xl text-sm font-semibold ${accountType === value ? "bg-surface text-foreground" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {accountType === "partner" ? (
        <label className="mt-4 grid gap-2 text-sm font-medium">
          Which service will you provide?
          <select className="min-h-12 rounded-2xl border border-border bg-background px-4" value={partnerRole} onChange={(event) => setPartnerRole(event.target.value)} required>
            {partnerCategories.map((role) => (
              <option key={role.id} value={role.id}>{role.label}</option>
            ))}
          </select>
        </label>
      ) : null}
      <form className="mt-6 grid gap-5" onSubmit={onSubmit} noValidate>
        <div>
          <FieldLabel htmlFor="first-name">First name</FieldLabel>
          <input
            id="first-name"
            autoComplete="given-name"
            value={values.firstName}
            aria-invalid={Boolean(visible("firstName"))}
            onBlur={() => setTouched((current) => ({ ...current, firstName: true }))}
            onChange={(event) => set("firstName", event.target.value)}
            className={textFieldClass(visible("firstName") ? "error" : success("firstName", "ok") ? "success" : "idle")}
          />
          <FieldMessage id="first-name-message" error={visible("firstName")} success={success("firstName", "Looks good")} />
        </div>
        <div>
          <FieldLabel htmlFor="other-name" optional>
            Other name
          </FieldLabel>
          <input
            id="other-name"
            autoComplete="additional-name"
            placeholder="Middle name or additional name"
            value={values.otherName}
            onBlur={() => setTouched((current) => ({ ...current, otherName: true }))}
            onChange={(event) => set("otherName", event.target.value)}
            className={textFieldClass(visible("otherName") ? "error" : "idle")}
          />
          <FieldMessage id="other-name-message" error={visible("otherName")} />
        </div>
        <div>
          <FieldLabel htmlFor="last-name">Last name</FieldLabel>
          <input
            id="last-name"
            autoComplete="family-name"
            value={values.lastName}
            aria-invalid={Boolean(visible("lastName"))}
            onBlur={() => setTouched((current) => ({ ...current, lastName: true }))}
            onChange={(event) => set("lastName", event.target.value)}
            className={textFieldClass(visible("lastName") ? "error" : success("lastName", "ok") ? "success" : "idle")}
          />
          <FieldMessage id="last-name-message" error={visible("lastName")} success={success("lastName", "Looks good")} />
        </div>
        <div>
          <FieldLabel htmlFor="email">Email address</FieldLabel>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={values.email}
            aria-invalid={Boolean(visible("email"))}
            onBlur={() => setTouched((current) => ({ ...current, email: true }))}
            onChange={(event) => set("email", event.target.value)}
            className={textFieldClass(visible("email") ? "error" : success("email", "ok") ? "success" : "idle")}
          />
          <FieldMessage id="email-message" error={visible("email")} success={success("email", "Valid email")} />
        </div>
        <PhoneField
          countryIso={values.countryIso}
          phone={values.phone}
          error={visible("phone") || visible("countryIso")}
          success={touched.phone && !errors.phone && values.phone ? "Phone number added" : undefined}
          onCountry={(iso) => set("countryIso", iso)}
          onPhone={(phone) => set("phone", phone)}
          onBlur={() => setTouched((current) => ({ ...current, phone: true }))}
        />
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          value={values.password}
          error={visible("password")}
          success={success("password", "Ready to use")}
          onBlur={() => setTouched((current) => ({ ...current, password: true }))}
          onChange={(password) => set("password", password)}
          showStrength
        />
        <PasswordField
          id="confirm-password"
          label="Confirm password"
          autoComplete="new-password"
          value={values.confirmPassword}
          error={visible("confirmPassword")}
          success={touched.confirmPassword && !errors.confirmPassword && values.confirmPassword ? "Passwords match" : undefined}
          onBlur={() => setTouched((current) => ({ ...current, confirmPassword: true }))}
          onChange={(confirmPassword) => set("confirmPassword", confirmPassword)}
        />
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            checked={values.terms}
            onChange={(event) => {
              set("terms", event.target.checked);
              setTouched((current) => ({ ...current, terms: true }));
            }}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="font-semibold text-primary">
              Terms & Conditions
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="font-semibold text-primary">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {visible("terms") ? <p className="-mt-3 text-sm text-danger">{visible("terms")}</p> : null}
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            checked={values.marketing}
            onChange={(event) => set("marketing", event.target.checked)}
            className="mt-1 h-4 w-4 accent-primary"
          />
          <span>Keep me updated with relocation tips and important announcements.</span>
        </label>
        {formError ? (
          <p role="alert" className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">
            {formError}
          </p>
        ) : null}
        <Button type="submit" className="min-h-14 w-full text-base" disabled={!parsed.success || pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {pending ? "Creating your account" : "Create My Account"}
        </Button>
      </form>
      <SocialSignIn intent="signup" />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href={returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login"} className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </div>
  );
}
