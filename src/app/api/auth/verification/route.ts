import { consumeVerification, saveVerification } from "@/lib/auth/verification-store";
import { sendVerificationEmail } from "@/lib/auth/verification-mail";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; name?: string; token?: string; origin?: string } | null;
  const email = body?.email?.trim().toLowerCase() ?? "";
  const token = body?.token?.trim() ?? "";
  if (!email.includes("@") || token.length < 8) return Response.json({ message: "The verification email could not be prepared." }, { status: 400 });
  const origin = safeOrigin(body?.origin, request);
  const href = `${origin}/auth/confirm?token=${encodeURIComponent(token)}`;
  await saveVerification({ token, email, name: body?.name?.trim() || email.split("@")[0] || "there" });
  const message = await sendVerificationEmail({ name: body?.name?.trim() || "", email, href });
  return Response.json({ provider: message.provider, href, subject: message.subject, html: message.html });
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")?.trim() ?? "";
  if (!token) return Response.json({ message: "That verification link has expired. Request a new email." }, { status: 400 });
  const match = await consumeVerification(token);
  if (!match) return Response.json({ message: "That verification link has expired. Request a new email." }, { status: 410 });
  return Response.json({ ok: true, email: match.email, name: match.name });
}

function safeOrigin(given: string | undefined, request: Request) {
  const fallback = new URL(request.url).origin;
  if (!given) return fallback;
  try {
    const url = new URL(given);
    if (url.origin === fallback) return url.origin;
  } catch {
    /* use the request origin */
  }
  return fallback;
}
