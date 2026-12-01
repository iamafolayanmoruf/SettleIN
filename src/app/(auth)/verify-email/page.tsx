import type { Metadata } from "next";
import { VerifyEmailView } from "@/components/auth/verify-view";

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Confirm the email address on your SettlingIN account.",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return <VerifyEmailView />;
}
