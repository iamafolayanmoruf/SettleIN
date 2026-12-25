import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { cancelCleaningBooking, loadCleaningBooking, publicBooking, saveCleaningReview, saveReviewPhoto } from "@/lib/cleaning/store";
import { reconcileSession } from "@/lib/payments/engine";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Sign in to see this booking." }, { status: 401 });
  const { id } = await context.params;
  const booking = await loadCleaningBooking(id, true);
  if (!booking || booking.userId !== user.id) return Response.json({ message: "That booking could not be found." }, { status: 404 });
  return Response.json({ booking: publicBooking(booking, "member") });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Sign in to update this booking." }, { status: 401 });
  const { id } = await context.params;
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const booking = await loadCleaningBooking(id, true);
    if (!booking || booking.userId !== user.id) return Response.json({ message: "That booking could not be found." }, { status: 404 });
    const file = form.get("photo");
    let photoPath = "";
    if (file instanceof File && file.size > 0) {
      const uploaded = await saveReviewPhoto(user.id, file);
      if (!uploaded.ok) return Response.json({ message: uploaded.message }, { status: 400 });
      photoPath = uploaded.path;
    }
    const saved = await saveCleaningReview({
      bookingId: id,
      userId: user.id,
      rating: Number(form.get("rating")),
      body: String(form.get("body") ?? ""),
      issue: String(form.get("issue") ?? ""),
      photoPath,
    });
    if (!saved.ok) return Response.json({ message: saved.message }, { status: 400 });
    return Response.json({ ok: true, message: "Thank you. Your review has been saved." });
  }
  const body = (await request.json().catch(() => null)) as { action?: string; reason?: string; sessionId?: string } | null;
  if (body?.action === "reconcile" && body.sessionId) {
    const result = await reconcileSession(body.sessionId, "system");
    return Response.json(result, { status: result.ok ? 200 : 402 });
  }
  if (body?.action === "cancel") {
    const cancelled = await cancelCleaningBooking(id, user.id, body.reason ?? "");
    if (!cancelled.ok) return Response.json({ message: cancelled.message }, { status: 400 });
    return Response.json({ ok: true });
  }
  return Response.json({ message: "Choose what to do." }, { status: 400 });
}
