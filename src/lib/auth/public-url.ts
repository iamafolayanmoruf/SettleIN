const liveSite = "https://settle-in-pi.vercel.app";

export function publicOrigin() {
  if (typeof window !== "undefined" && /^https?:\/\//.test(window.location.origin)) return window.location.origin;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ?? "";
  if (configured) return configured;
  return liveSite;
}

export function authCallbackUrl() {
  return `${publicOrigin()}/auth/callback`;
}

export function passwordResetRedirect() {
  return `${authCallbackUrl()}?next=/reset-password`;
}
