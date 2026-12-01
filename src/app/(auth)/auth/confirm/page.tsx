import type { Metadata } from "next";
import { ConfirmView } from "@/components/auth/confirm-view";

export const metadata: Metadata = {
  title: "Confirm your email",
  robots: { index: false, follow: false },
};

export default function ConfirmPage() {
  return <ConfirmView />;
}
