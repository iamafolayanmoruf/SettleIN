import { clientIp, writeAudit } from "@/lib/admin/audit";
import { adminCookie, adminToken, keyMatches } from "@/lib/pickup/admin-auth";
import { createSupabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const attempts = new Map<string, { count: number; reset: number }>();

function allowed(ip: string) {
  const now = Date.now();
  const current = attempts.get(ip);
  if (!current || current.reset < now) {
    attempts.set(ip, { count: 1, reset: now + 60_000 });
    return true;
  }
  current.count += 1;
  return current.count <= 8;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!allowed(ip)) return Response.json({ message: "Too many attempts. Wait a minute." }, { status: 429 });
  const body = (await request.json().catch(() => null)) as { key?: string } | null;
  if (!keyMatches(body?.key ?? "")) {
    await writeAudit({ admin: "unknown", action: "admin-sign-in", target: "session", ip, status: "blocked" });
    return Response.json({ message: "That admin key does not match." }, { status: 401 });
  }
  const token = adminToken();
  if (!token) return Response.json({ message: "Set ADMIN_ACCESS_KEY before opening pricing in production." }, { status: 503 });
  const supabase = await createSupabaseServer();
  if (supabase) {
    await supabase.auth.getUser();
    await supabase.rpc("remember_admin_token", { token });
  }
  await writeAudit({ admin: "super-admin", action: "admin-sign-in", target: "session", ip, status: "ok" });
  const response = Response.json({ ok: true });
  response.headers.set("Set-Cookie", `${adminCookie}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
  return response;
}

export async function DELETE(request: Request) {
  await writeAudit({ admin: "super-admin", action: "admin-sign-out", target: "session", ip: clientIp(request), status: "ok" });
  const response = Response.json({ ok: true });
  response.headers.set("Set-Cookie", `${adminCookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  return response;
}
