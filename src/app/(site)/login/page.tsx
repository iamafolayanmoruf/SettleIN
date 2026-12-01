import type { Metadata } from "next";
import Link from "next/link";
import { LoginNotice } from "@/components/marketing/forms";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Login",
  description: "SettlingIN sign-in opens with the app. Leave your email and we will tell you when you can create an account.",
  path: "/login",
});

export default function LoginPage() {
  return (
    <>
      <PageHeader
        eyebrow="Login"
        title="Your plan will live here."
        lead="Accounts open with the app. You can check an email address here. Password sign-in is not on this page."
      />
      <div className="mx-auto max-w-lg px-5 py-14 md:px-8">
        <LoginNotice />
        <p className="mt-6 text-sm text-muted">
          New here? <Link className="font-semibold text-primary" href="/get-started">Get started</Link>
        </p>
      </div>
    </>
  );
}
