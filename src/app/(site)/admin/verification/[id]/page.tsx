import type { Metadata } from "next";
import { VerificationReview } from "@/components/admin/verification-review";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Partner application",
  robots: { index: false, follow: false },
};

export default async function PartnerApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await adminAccess();
  if (!canPath("/admin/verification", access.permissions)) return <AccessDenied />;
  const { id } = await params;
  return <VerificationReview userId={id} />;
}
