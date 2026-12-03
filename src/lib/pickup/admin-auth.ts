import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { isPlatformAdminEmail } from "@/lib/admin/access";
import { createSupabaseServer } from "@/lib/supabase/server";

export const adminCookie = "si_pickup_admin";

function secret() {
  const configured = process.env.ADMIN_ACCESS_KEY?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "settlingin-preview-admin";
  return "";
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_ACCESS_KEY?.trim()) || process.env.NODE_ENV !== "production";
}

export function adminToken() {
  const key = secret();
  if (!key) return "";
  return createHmac("sha256", key).update("settlingin-pickup-admin").digest("hex");
}

export function keyMatches(key: string) {
  const configured = process.env.ADMIN_ACCESS_KEY?.trim();
  if (configured) return key === configured;
  return process.env.NODE_ENV !== "production";
}

export function grantAdminSession(response: NextResponse) {
  const token = adminToken();
  if (!token) return response;
  response.cookies.set(adminCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function isAdmin() {
  const token = adminToken();
  const given = (await cookies()).get(adminCookie)?.value ?? "";
  if (token && token.length === given.length && timingSafeEqual(Buffer.from(token), Buffer.from(given))) return true;
  const supabase = await createSupabaseServer();
  if (!supabase) return false;
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email?.trim().toLowerCase() ?? "";
  if (data.user?.email_confirmed_at && isPlatformAdminEmail(email)) return true;
  if (!email) return false;
  const { data: staff } = await supabase.from("admin_staff").select("status").eq("email", email).maybeSingle();
  return staff?.status === "active";
}
