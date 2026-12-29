const METHOD_KEY = "settlingin.authMethod";

type SocialUser = {
  app_metadata?: Record<string, unknown> | null;
  identities?: { provider?: string | null }[] | null;
};

export function isSocialProvider(value: unknown) {
  return typeof value === "string" && (value === "google" || value === "apple" || value === "azure" || value.startsWith("custom:"));
}

export function isSocialAccount(user: SocialUser | null | undefined) {
  if (!user) return false;
  const metadata = user.app_metadata ?? {};
  if (isSocialProvider(metadata.provider)) return true;
  const providers = Array.isArray(metadata.providers) ? metadata.providers : [];
  if (providers.some(isSocialProvider)) return true;
  return (user.identities ?? []).some((identity) => isSocialProvider(identity.provider));
}

export function googleReturn(request: Request) {
  const intent = new URL(request.url).searchParams.get("intent");
  if (intent === "login" || intent === "signup") return true;
  return /(?:^|; )settlingin_google_intent=(signup|login)(?:;|$)/.test(request.headers.get("cookie") ?? "");
}

export function rememberAuthMethod(method: "google" | "password") {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(METHOD_KEY, method);
}

export function rememberedAuthMethod() {
  if (typeof window === "undefined") return null;
  const value = window.localStorage.getItem(METHOD_KEY);
  return value === "google" || value === "password" ? value : null;
}
