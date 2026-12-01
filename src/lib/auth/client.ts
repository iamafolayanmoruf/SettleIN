import { findCountry } from "./countries";
import type { RegisterInput } from "./schema";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import type { AccountProfile, AuthResult, SocialProvider } from "./types";

const ACCOUNTS_KEY = "settlingin.accounts";
const SESSION_KEY = "settlingin.session";
const PENDING_KEY = "settlingin.pendingEmail";

type StoredAccount = AccountProfile & {
  passwordHash: string;
  salt: string;
  verified: boolean;
  verifyToken: string | null;
};

type LocalSession = { email: string };

function readAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as StoredAccount[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: StoredAccount[]) {
  window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function pendingEmail() {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(PENDING_KEY) ?? "";
}

function rememberEmail(email: string) {
  window.sessionStorage.setItem(PENDING_KEY, email);
}

async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  const buffer = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(buffer)].map((item) => item.toString(16).padStart(2, "0")).join("");
}

function profileFromMetadata(email: string, id: string, metadata: Record<string, unknown>): AccountProfile {
  const text = (key: string) => (typeof metadata[key] === "string" ? (metadata[key] as string) : "");
  return {
    id,
    email,
    firstName: text("first_name") || email.split("@")[0] || "there",
    otherName: text("other_name"),
    lastName: text("last_name"),
    phone: text("phone"),
    countryIso: text("country_iso") || "GB",
    marketing: metadata.marketing === true,
  };
}

export async function currentAccount(): Promise<AccountProfile | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user?.email) return null;
    return profileFromMetadata(user.email, user.id, user.user_metadata ?? {});
  }
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw) as LocalSession;
    const account = readAccounts().find((item) => item.email === session.email && item.verified);
    if (!account) return null;
    return {
      id: account.id,
      firstName: account.firstName,
      otherName: account.otherName,
      lastName: account.lastName,
      email: account.email,
      phone: account.phone,
      countryIso: account.countryIso,
      marketing: account.marketing,
    };
  } catch {
    return null;
  }
}

export async function createAccount(input: RegisterInput): Promise<AuthResult> {
  const country = findCountry(input.countryIso);
  const phone = `${country.dial} ${input.phone.replace(/\D/g, "")}`;
  const email = input.email.trim().toLowerCase();
  const supabase = getSupabase();

  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        data: {
          first_name: input.firstName.trim(),
          other_name: input.otherName.trim(),
          last_name: input.lastName.trim(),
          phone,
          country_iso: input.countryIso,
          marketing: input.marketing,
        },
      },
    });
    if (error) {
      const exists = /already registered|already exists/i.test(error.message);
      return { ok: false, message: exists ? "An account with this email already exists. Sign in instead." : error.message, code: exists ? "exists" : "invalid" };
    }
    if (data.session) await supabase.auth.signOut();
    rememberEmail(email);
    return { ok: true };
  }

  const accounts = readAccounts();
  const existing = accounts.find((account) => account.email === email);
  if (existing?.verified) {
    return { ok: false, message: "An account with this email already exists. Sign in instead.", code: "exists" };
  }
  const salt = crypto.randomUUID();
  const passwordHash = await digest(`${salt}:${input.password}`);
  const next: StoredAccount = {
    id: existing?.id ?? crypto.randomUUID(),
    firstName: input.firstName.trim(),
    otherName: input.otherName.trim(),
    lastName: input.lastName.trim(),
    email,
    phone,
    countryIso: input.countryIso,
    marketing: input.marketing,
    passwordHash,
    salt,
    verified: false,
    verifyToken: crypto.randomUUID(),
  };
  writeAccounts(existing ? accounts.map((account) => (account.email === email ? next : account)) : [...accounts, next]);
  rememberEmail(email);
  return { ok: true };
}

export async function signIn(emailInput: string, password: string): Promise<AuthResult> {
  const email = emailInput.trim().toLowerCase();
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const unverified = /not confirmed|email not confirmed/i.test(error.message);
      if (unverified) rememberEmail(email);
      return {
        ok: false,
        code: unverified ? "unverified" : "invalid",
        message: unverified ? "Verify your email before signing in." : "That email and password do not match.",
      };
    }
    return { ok: true };
  }

  const account = readAccounts().find((item) => item.email === email);
  if (!account) return { ok: false, message: "That email and password do not match.", code: "invalid" };
  const passwordHash = await digest(`${account.salt}:${password}`);
  if (passwordHash !== account.passwordHash) {
    return { ok: false, message: "That email and password do not match.", code: "invalid" };
  }
  if (!account.verified) {
    rememberEmail(email);
    return { ok: false, message: "Verify your email before signing in.", code: "unverified" };
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ email }));
  return { ok: true };
}

export async function signInWithSocial(provider: SocialProvider): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) {
    return {
      ok: false,
      message: "Social sign-in opens once Supabase is connected. Use your email to create an account for now.",
    };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/auth/confirm` },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function signOut() {
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  window.localStorage.removeItem(SESSION_KEY);
}

export function verificationPreview() {
  if (isSupabaseConfigured() || typeof window === "undefined") return null;
  const email = pendingEmail();
  const account = readAccounts().find((item) => item.email === email && item.verifyToken);
  if (!account?.verifyToken) return null;
  return { email: account.email, href: `/auth/confirm?token=${account.verifyToken}` };
}

export async function resendVerification(emailInput?: string): Promise<AuthResult> {
  const email = (emailInput || pendingEmail()).trim().toLowerCase();
  if (!email) return { ok: false, message: "Add the email address that should receive the link." };
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/confirm` },
    });
    if (error) return { ok: false, message: error.message };
    rememberEmail(email);
    return { ok: true };
  }
  const accounts = readAccounts();
  const account = accounts.find((item) => item.email === email);
  if (!account) return { ok: false, message: "We could not find that account. Create one to continue." };
  if (account.verified) return { ok: false, message: "This email is already verified. Sign in instead." };
  account.verifyToken = crypto.randomUUID();
  writeAccounts(accounts.map((item) => (item.email === email ? account : item)));
  rememberEmail(email);
  return { ok: true };
}

export async function changePendingEmail(nextEmail: string): Promise<AuthResult> {
  const email = nextEmail.trim().toLowerCase();
  const current = pendingEmail();
  const supabase = getSupabase();
  if (supabase) {
    rememberEmail(email);
    return resendVerification(email);
  }
  const accounts = readAccounts();
  const account = accounts.find((item) => item.email === current);
  if (!account || account.verified) return { ok: false, message: "Create an account before changing the email." };
  if (accounts.some((item) => item.email === email && item.email !== current)) {
    return { ok: false, message: "An account with this email already exists.", code: "exists" };
  }
  account.email = email;
  account.verifyToken = crypto.randomUUID();
  writeAccounts(accounts.map((item) => (item.id === account.id ? account : item)));
  rememberEmail(email);
  return { ok: true };
}

export async function completeVerification(href: string): Promise<AuthResult> {
  const url = new URL(href);
  const supabase = getSupabase();
  const code = url.searchParams.get("code");
  if (supabase && code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return { ok: false, message: "That verification link has expired. Request a new email." };
    return { ok: true };
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session) return { ok: true };
  }
  const token = url.searchParams.get("token");
  if (!token || isSupabaseConfigured()) {
    return { ok: false, message: "That verification link has expired. Request a new email." };
  }
  const accounts = readAccounts();
  const account = accounts.find((item) => item.verifyToken === token);
  if (!account) {
    const existing = window.localStorage.getItem(SESSION_KEY);
    if (existing) return { ok: true };
    return { ok: false, message: "That verification link has expired. Request a new email." };
  }
  account.verified = true;
  account.verifyToken = null;
  writeAccounts(accounts.map((item) => (item.id === account.id ? account : item)));
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ email: account.email }));
  return { ok: true };
}
