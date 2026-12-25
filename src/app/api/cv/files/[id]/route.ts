import { requirePermission } from "@/lib/admin/permissions";
import { signedInCvUser } from "@/lib/cv/auth";
import { signedCvFile } from "@/lib/cv/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const admin = new URL(request.url).searchParams.get("admin") === "1";
  if (admin) {
    const gate = await requirePermission("bookings");
    if (gate.error) return Response.json({ message: gate.error.message }, { status: gate.error.status });
    const file = await signedCvFile(id, "", true);
    if (!file) return Response.json({ message: "That file could not be opened." }, { status: 404 });
    return Response.redirect(file.url);
  }
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to download this file." }, { status: 401 });
  const file = await signedCvFile(id, user.id, false);
  if (!file) return Response.json({ message: "That file could not be opened." }, { status: 404 });
  return Response.redirect(file.url);
}
