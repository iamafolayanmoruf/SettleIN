import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { AuthShell } from "@/components/auth/shell";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Create account",
  description: "Create your free SettlingIN account and begin your journey to settling comfortably in the United Kingdom.",
  path: "/create-account",
});

export default function CreateAccountPage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[1.75rem] bg-card" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
