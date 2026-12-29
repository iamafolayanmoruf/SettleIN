import type { Metadata } from "next";
import { SimpleAccommodationDesk } from "@/components/accommodation/simple-desk";
import { adminAccess, canPath } from "@/lib/admin/permissions";
import { AccessDenied } from "@/components/admin/access-denied";

export const metadata: Metadata = {
  title: "Accommodation Request",
  robots: { index: false, follow: false },
};

export default async function AdminAccommodationPage() {
  const access = await adminAccess();
  if (!canPath("/admin/accommodation", access.permissions)) return <AccessDenied />;
  return <SimpleAccommodationDesk />;
}