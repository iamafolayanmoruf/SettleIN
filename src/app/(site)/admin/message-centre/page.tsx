import { MessageCentre } from "@/components/admin/message-centre";
import { adminAccess, canPath } from "@/lib/admin/permissions";

export const dynamic = "force-dynamic";

export default async function MessageCentrePage() {
  const access = await adminAccess();
  if (!canPath("/admin/message-centre", access.permissions) && !access.permissions.includes("broadcasts") && !access.permissions.includes("users")) {
    return <p className="text-sm leading-6 text-muted">Your role does not include this section.</p>;
  }
  return <MessageCentre />;
}
