import { AccessDenied } from "@/components/admin/access-denied";
import { MessageCentre } from "@/components/admin/message-centre";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function MessageCentrePage() {
  const access = await adminAccess();
  if (!canPath("/admin/message-centre", access.permissions)) {
    return <AccessDenied />;
  }
  return <MessageCentre />;
}
