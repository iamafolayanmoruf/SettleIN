const liveSite = "https://settle-in-pi.vercel.app";

export function publicOrigin() {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ?? "";
  if (configured.startsWith("https://")) return configured;
  if (typeof window !== "undefined" && window.location.origin.startsWith("https://")) return window.location.origin;
  return liveSite;
}

export function authCallbackUrl() {
  return `${publicOrigin()}/auth/callback`;
}
