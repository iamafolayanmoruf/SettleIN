import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/shell";
import { SignInForm } from "@/components/auth/sign-in-form";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Sign in",
  description: "Sign in to SettlingIN and continue your UK settlement plan.",
  path: "/login",
});

export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" lead="Your plan, your checklist, and the next step in the UK are waiting.">
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[1.75rem] bg-card" />}>
        <SignInForm />
      </Suspense>
    </AuthShell>
  );
}
