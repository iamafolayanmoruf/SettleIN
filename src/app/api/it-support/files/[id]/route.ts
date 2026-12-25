import { requirePermission } from "@/lib/admin/permissions";
import { signedInCvUser } from "@/lib/cv/auth";
import { findItTechnician, signedItSupportFile } from "@/lib/it-support/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const admin = new URL(request.url).searchParams.get("admin") === "1";
  if (admin) {
    const gate = await requirePermission("bookings");
    if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
    const file = await signedItSupportFile({ fileId: id, userId: "", actorEmail: gate.access.email, admin: true, technician: false });
    if (!file) return Response.json({ message: "That file could not be opened." }, { status: 404 });
    return Response.redirect(file.url);
  }
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to download this file." }, { status: 401 });
  const technician = Boolean(await findItTechnician(user.email));
  const file = await signedItSupportFile({ fileId: id, userId: user.id, actorEmail: user.email, admin: false, technician });
  if (!file) return Response.json({ message: "That file could not be opened." }, { status: 404 });
  return Response.redirect(file.url);
}
