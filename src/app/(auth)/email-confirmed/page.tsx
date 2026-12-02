import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailConfirmedScreen } from "@/components/auth/email-confirmed-screen";

export const metadata: Metadata = {
  title: "Email confirmed",
  description: "Your SettlingIN email address is confirmed.",
  robots: { index: false, follow: false },
};

export default function EmailConfirmedPage() {
  return (
    <Suspense fallback={<p className="px-5 py-16 text-center text-muted">Confirming your email…</p>}>
      <EmailConfirmedScreen />
    </Suspense>
  );
}
