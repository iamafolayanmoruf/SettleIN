import { findCountry } from "./countries";
import type { RegisterInput } from "./schema";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import type { AccountProfile, AuthResult, SocialProvider } from "./types";

const ACCOUNTS_KEY = "settlingin.accounts";
const SESSION_KEY = "settlingin.session";
const PENDING_KEY = "settlingin.pendingEmail";
const MAIL_KEY = "settlingin.verificationMail";

export type VerificationMail = { provider: "resend" | "preview"; href: string; subject: string; html: string; email: string };

type StoredAccount = Omit<AccountProfile, "emailVerified"> & {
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

function profileFromMetadata(email: string, id: string, metadata: Record<string, unknown>, emailVerified: boolean): AccountProfile {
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
    emailVerified,
    accountType: metadata.account_type === "partner" ? "partner" : "individual",
    partnerRole: text("partner_role"),
  };
}

function toProfile(account: StoredAccount): AccountProfile {
  return {
    id: account.id,
    firstName: account.firstName,
    otherName: account.otherName,
    lastName: account.lastName,
    email: account.email,
    phone: account.phone,
    countryIso: account.countryIso,
    marketing: account.marketing,
    emailVerified: account.verified,
    accountType: account.accountType === "partner" ? "partner" : "individual",
    partnerRole: account.partnerRole ?? "",
  };
}

function sessionEmail() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return "";
    return (JSON.parse(raw) as LocalSession).email ?? "";
  } catch {
    return "";
  }
}

function startSession(email: string) {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ email }));
  rememberEmail(email);
}

export async function currentAccount(): Promise<AccountProfile | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user?.email) {
      return profileFromMetadata(user.email, user.id, user.user_metadata ?? {}, Boolean(user.email_confirmed_at));
    }
  }
  const email = sessionEmail();
  if (!email) return null;
  const account = readAccounts().find((item) => item.email === email);
  return account ? toProfile(account) : null;
}

export async function createAccount(
  input: RegisterInput,
  extras?: { accountType?: "individual" | "partner"; partnerRole?: string },
): Promise<AuthResult> {
  const accountType = extras?.accountType === "partner" ? "partner" : "individual";
  const partnerRole = accountType === "partner" ? extras?.partnerRole || "Driver" : "";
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
          account_type: accountType,
          partner_role: partnerRole,
        },
      },
    });
    if (error) {
      const exists = /already registered|already exists/i.test(error.message);
      return { ok: false, message: exists ? "An account with this email already exists. Sign in instead." : error.message, code: exists ? "exists" : "invalid" };
    }
    const verified = Boolean(data.session?.user.email_confirmed_at);
    const salt = crypto.randomUUID();
    const passwordHash = await digest(`${salt}:${input.password}`);
    const local: StoredAccount = {
      id: data.user?.id ?? crypto.randomUUID(),
      firstName: input.firstName.trim(),
      otherName: input.otherName.trim(),
      lastName: input.lastName.trim(),
      email,
      phone,
      countryIso: input.countryIso,
      marketing: input.marketing,
      accountType,
      partnerRole,
      passwordHash,
      salt,
      verified,
      verifyToken: null,
    };
    const accounts = readAccounts().filter((account) => account.email !== email);
    writeAccounts([...accounts, local]);
    startSession(email);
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
    accountType,
    partnerRole,
    passwordHash,
    salt,
    verified: false,
    verifyToken: crypto.randomUUID(),
  };
  writeAccounts(existing ? accounts.map((account) => (account.email === email ? next : account)) : [...accounts, next]);
  startSession(email);
  if (next.verifyToken) await deliverVerification(email, `${next.firstName} ${next.lastName}`, next.verifyToken);
  return { ok: true };
}

export async function signIn(emailInput: string, password: string): Promise<AuthResult> {
  const email = emailInput.trim().toLowerCase();
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const unverified = /not confirmed|email not confirmed/i.test(error.message);
      if (unverified) {
        const local = readAccounts().find((item) => item.email === email);
        if (local && (await digest(`${local.salt}:${password}`)) === local.passwordHash) {
          startSession(email);
          return { ok: true };
        }
      }
      return { ok: false, message: "That email and password do not match.", code: "invalid" };
    }
    return { ok: true };
  }

  const account = readAccounts().find((item) => item.email === email);
  if (!account) return { ok: false, message: "That email and password do not match.", code: "invalid" };
  const passwordHash = await digest(`${account.salt}:${password}`);
  if (passwordHash !== account.passwordHash) {
    return { ok: false, message: "That email and password do not match.", code: "invalid" };
  }
  startSession(email);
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
  const email = sessionEmail() || pendingEmail();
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
  await deliverVerification(email, `${account.firstName} ${account.lastName}`, account.verifyToken);
  return { ok: true };
}

export async function changePendingEmail(nextEmail: string): Promise<AuthResult> {
  const email = nextEmail.trim().toLowerCase();
  const current = sessionEmail() || pendingEmail();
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
  startSession(email);
  await deliverVerification(email, `${account.firstName} ${account.lastName}`, account.verifyToken);
  return { ok: true };
}

export function latestVerificationMail(): VerificationMail | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(MAIL_KEY) || "null") as VerificationMail | null;
    return parsed?.href ? parsed : null;
  } catch {
    return null;
  }
}

export async function completeVerification(href: string): Promise<AuthResult & { email?: string }> {
  const url = new URL(href);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const supabase = getSupabase();
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash") || hash.get("token_hash");
  const type = url.searchParams.get("type") || hash.get("type") || "signup";
  if (supabase && code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return { ok: false, message: "That verification link has expired. Request a new email." };
    const confirmed = data.session?.user.email;
    if (confirmed) markVerified(confirmed);
    return { ok: true, email: confirmed ?? undefined };
  }
  if (supabase && tokenHash) {
    const otpType = type === "email_change" || type === "recovery" || type === "invite" || type === "magiclink" ? type : "signup";
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
    if (error) return { ok: false, message: "That verification link has expired. Request a new email." };
    const confirmed = data.user?.email;
    if (confirmed) markVerified(confirmed);
    return { ok: true, email: confirmed ?? undefined };
  }
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");
  if (supabase && accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) return { ok: false, message: "That verification link has expired. Request a new email." };
    const confirmed = data.user?.email;
    if (confirmed) markVerified(confirmed);
    return { ok: true, email: confirmed ?? undefined };
  }
  const token = url.searchParams.get("token");
  if (token) {
    const remote = await fetch(`/api/auth/verification?token=${encodeURIComponent(token)}`).catch(() => null);
    const body = remote ? await remote.json().catch(() => null) : null;
    if (remote?.ok && body?.email) {
      markVerified(body.email);
      return { ok: true, email: body.email };
    }
    const account = readAccounts().find((item) => item.verifyToken === token);
    if (account) {
      markVerified(account.email);
      return { ok: true, email: account.email };
    }
  }
  const current = readAccounts().find((item) => item.email === sessionEmail());
  if (current?.verified) return { ok: true, email: current.email };
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.email_confirmed_at && data.session.user.email) {
      markVerified(data.session.user.email);
      return { ok: true, email: data.session.user.email };
    }
  }
  return { ok: false, message: "That verification link has expired. Request a new email." };
}

async function deliverVerification(email: string, name: string, token: string) {
  const response = await fetch("/api/auth/verification", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name, token, origin: window.location.origin }),
  }).catch(() => null);
  const body = response ? await response.json().catch(() => null) : null;
  if (!response?.ok || !body?.href) return null;
  const mail: VerificationMail = { provider: body.provider === "resend" ? "resend" : "preview", href: body.href, subject: body.subject, html: body.html, email };
  window.sessionStorage.setItem(MAIL_KEY, JSON.stringify(mail));
  return mail;
}

export async function updateAccount(patch: Partial<Pick<AccountProfile, "firstName" | "otherName" | "lastName" | "phone" | "marketing">>): Promise<AuthResult> {
  const email = sessionEmail();
  const accounts = readAccounts();
  const account = accounts.find((item) => item.email === email);
  if (!account) return { ok: false, message: "Sign in again to save these details." };
  if (patch.firstName !== undefined && patch.firstName.trim().length < 1) return { ok: false, message: "Enter your first name." };
  if (patch.lastName !== undefined && patch.lastName.trim().length < 1) return { ok: false, message: "Enter your last name." };
  const next = {
    ...account,
    firstName: patch.firstName?.trim() ?? account.firstName,
    otherName: patch.otherName?.trim() ?? account.otherName,
    lastName: patch.lastName?.trim() ?? account.lastName,
    phone: patch.phone?.trim() ?? account.phone,
    marketing: patch.marketing ?? account.marketing,
  };
  writeAccounts(accounts.map((item) => (item.email === email ? next : item)));
  const supabase = getSupabase();
  if (supabase) {
    await supabase.auth.updateUser({
      data: { first_name: next.firstName, other_name: next.otherName, last_name: next.lastName, phone: next.phone, marketing: next.marketing },
    });
  }
  return { ok: true };
}

export async function changePassword(current: string, nextPassword: string): Promise<AuthResult> {
  if (nextPassword.length < 8) return { ok: false, message: "Use at least 8 characters." };
  const email = sessionEmail();
  const accounts = readAccounts();
  const account = accounts.find((item) => item.email === email);
  if (!account) return { ok: false, message: "Sign in again to change your password." };
  const currentHash = await digest(`${account.salt}:${current}`);
  if (currentHash !== account.passwordHash) return { ok: false, message: "The current password is not right." };
  const salt = crypto.randomUUID();
  const passwordHash = await digest(`${salt}:${nextPassword}`);
  writeAccounts(accounts.map((item) => (item.email === email ? { ...item, salt, passwordHash } : item)));
  const supabase = getSupabase();
  if (supabase) {
    const signed = await supabase.auth.signInWithPassword({ email, password: current });
    if (!signed.error) await supabase.auth.updateUser({ password: nextPassword });
  }
  return { ok: true };
}

export async function deleteAccount(password: string): Promise<AuthResult> {
  const email = sessionEmail();
  const accounts = readAccounts();
  const account = accounts.find((item) => item.email === email);
  if (!account) return { ok: false, message: "Sign in again to delete this account." };
  const currentHash = await digest(`${account.salt}:${password}`);
  if (currentHash !== account.passwordHash) return { ok: false, message: "The password is not right." };
  writeAccounts(accounts.filter((item) => item.email !== email));
  window.localStorage.removeItem(SESSION_KEY);
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  return { ok: true };
}

function markVerified(email: string) {
  const accounts = readAccounts();
  writeAccounts(
    accounts.map((item) => (item.email === email ? { ...item, verified: true, verifyToken: null } : item)),
  );
  startSession(email);
}
