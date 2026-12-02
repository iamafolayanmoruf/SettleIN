import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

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

export async function isAdmin() {
  const token = adminToken();
  const given = (await cookies()).get(adminCookie)?.value ?? "";
  if (!token || token.length !== given.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(given));
}
