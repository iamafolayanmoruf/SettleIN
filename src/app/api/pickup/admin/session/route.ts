import { adminCookie, adminToken, keyMatches } from "@/lib/pickup/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { key?: string } | null;
  if (!keyMatches(body?.key ?? "")) {
    return Response.json({ message: "That admin key does not match." }, { status: 401 });
  }
  const token = adminToken();
  if (!token) return Response.json({ message: "Set ADMIN_ACCESS_KEY before opening pricing in production." }, { status: 503 });
  const response = Response.json({ ok: true });
  response.headers.set("Set-Cookie", `${adminCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return response;
}

export async function DELETE() {
  const response = Response.json({ ok: true });
  response.headers.set("Set-Cookie", `${adminCookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return response;
}
