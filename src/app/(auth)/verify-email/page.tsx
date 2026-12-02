import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyEmailView } from "@/components/auth/verify-view";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Confirm the email address on your SettlingIN account.",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-center text-muted">Opening verification…</p>}>
      <VerifyEmailView />
    </Suspense>
  );
}
