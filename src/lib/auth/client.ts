import { authCallbackUrl, passwordResetRedirect } from "./public-url";
import { findCountry } from "./countries";
import { safeReturnPath } from "./return-path";
import type { RegisterInput } from "./schema";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { isSocialAccount, rememberAuthMethod } from "./social-account";
import type { AccountProfile, AccountType, AuthResult, SocialProvider } from "./types";

const PENDING_KEY = "settlingin.pendingEmail";
const RETURN_KEY = "settlingin.returnTo";

export function rememberReturnPath(value: string | null | undefined) {
  if (typeof window === "undefined") return;
  const path = safeReturnPath(value);
  if (path) window.sessionStorage.setItem(RETURN_KEY, path);
  else window.sessionStorage.removeItem(RETURN_KEY);
}

export function storedReturnPath() {
  if (typeof window === "undefined") return null;
  return safeReturnPath(window.sessionStorage.getItem(RETURN_KEY));
}

type ProfileRow = {
  id: string;
  first_name: string;
  other_name: string;
  last_name: string;
  phone: string;
  country_iso: string;
  marketing: boolean;
  account_type: string;
  partner_role: string;
  onboarding_complete: boolean;
  date_of_birth?: string | null;
  postcode?: string;
  avatar_url?: string;
  cities_covered?: string;
  areas_covered?: string;
  national_insurance?: string;
  verification_status?: string;
  created_at?: string;
  partner_verified?: boolean;
  partner_verified_at?: string | null;
  partner_verified_by?: string;
};

const missing = "Supabase is not connected yet. Add the project URL and anon key, then restart the site.";

export function pendingEmail() {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(PENDING_KEY) ?? "";
}

function rememberEmail(email: string) {
  window.sessionStorage.setItem(PENDING_KEY, email);
}

function callbackUrl() {
  return authCallbackUrl();
}

function text(metadata: Record<string, unknown>, key: string) {
  return typeof metadata[key] === "string" ? metadata[key] : "";
}

function profileFrom(user: { id: string; email?: string; email_confirmed_at?: string | null; created_at?: string; user_metadata: Record<string, unknown>; app_metadata?: Record<string, unknown>; identities?: { provider?: string | null }[] | null }, row: ProfileRow | null): AccountProfile {
  const metadata = user.user_metadata ?? {};
  const accountType: AccountType = row?.account_type === "partner" || metadata.account_type === "partner" ? "partner" : "individual";
  return {
    id: user.id,
    email: user.email ?? "",
    firstName: row?.first_name || text(metadata, "first_name") || user.email?.split("@")[0] || "there",
    otherName: row?.other_name || text(metadata, "other_name"),
    lastName: row?.last_name || text(metadata, "last_name"),
    phone: row?.phone || text(metadata, "phone"),
    countryIso: row?.country_iso || text(metadata, "country_iso") || "GB",
    marketing: row?.marketing ?? metadata.marketing === true,
    emailVerified: Boolean(user.email_confirmed_at) || isSocialAccount(user),
    accountType,
    partnerRole: row?.partner_role || text(metadata, "partner_role"),
    onboardingComplete: row?.onboarding_complete === true,
    dateOfBirth: row?.date_of_birth ? String(row.date_of_birth).slice(0, 10) : "",
    postcode: row?.postcode || "",
    avatarUrl: row?.avatar_url || "",
    citiesCovered: row?.cities_covered || "",
    areasCovered: row?.areas_covered || "",
    nationalInsurance: row?.national_insurance || "",
    verificationStatus: row?.verification_status || "not_submitted",
    createdAt: row?.created_at || user.created_at || "",
    partnerVerified: row?.partner_verified === true,
    partnerVerifiedAt: row?.partner_verified_at || "",
    partnerVerifiedBy: row?.partner_verified_by || "",
  };
}

export function membershipLabel(createdAt: string) {
  const started = Date.parse(createdAt);
  if (!Number.isFinite(started)) return "Newcomer";
  const veteranAt = new Date(started);
  veteranAt.setMonth(veteranAt.getMonth() + 1);
  return Date.now() >= veteranAt.getTime() ? "Veteran" : "Newcomer";
}

export function pathAfterConfirmation() {
  return "/dashboard";
}

export async function currentAccount(): Promise<AccountProfile | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user?.email) return null;
  const { data: row } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return profileFrom(user, row as ProfileRow | null);
}

export async function createAccount(
  input: RegisterInput,
  extras?: { accountType?: "individual" | "partner"; partnerRole?: string; returnTo?: string | null },
): Promise<AuthResult & { verified?: boolean }> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing, code: "invalid" };
  const accountType = extras?.accountType === "partner" ? "partner" : "individual";
  const partnerRole = accountType === "partner" ? extras?.partnerRole || "airport_driver" : "";
  const country = findCountry(input.countryIso);
  const phone = `${country.dial} ${input.phone.replace(/\D/g, "")}`;
  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: callbackUrl(),
      data: {
        first_name: input.firstName.trim(),
        other_name: input.otherName.trim(),
        last_name: input.lastName.trim(),
        phone,
        country_iso: input.countryIso,
        marketing: input.marketing,
        account_type: accountType,
        partner_role: partnerRole,
        return_to: accountType === "individual" ? safeReturnPath(extras?.returnTo) ?? "" : "",
      },
    },
  });
  if (error) {
    const exists = /already registered|already exists/i.test(error.message);
    return { ok: false, message: exists ? "An account with this email already exists. Sign in instead." : error.message, code: exists ? "exists" : "invalid" };
  }
  if (data.user && data.user.identities?.length === 0) {
    return { ok: false, message: "An account with this email already exists. Sign in instead.", code: "exists" };
  }
  rememberEmail(email);
  return { ok: true, verified: Boolean(data.session) };
}

export async function signIn(emailInput: string, password: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing, code: "invalid" };
  const email = emailInput.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const unverified = /not confirmed|email not confirmed/i.test(error.message);
    if (unverified) {
      rememberEmail(email);
      return { ok: false, message: "Confirm your email before signing in. We can send the link again from the verification page.", code: "unverified" };
    }
    return { ok: false, message: "That email and password do not match.", code: "invalid" };
  }
  if (!data.user?.email_confirmed_at && !isSocialAccount(data.user)) {
    rememberEmail(email);
    return { ok: false, message: "Confirm your email before signing in.", code: "unverified" };
  }
  const { data: profile } = await supabase.from("profiles").select("account_status").eq("id", data.user.id).maybeSingle();
  if (profile?.account_status === "suspended" || profile?.account_status === "banned") {
    await supabase.auth.signOut();
    return { ok: false, message: "This account is suspended. Contact SettlingIN support.", code: "invalid" };
  }
  rememberEmail(email);
  rememberAuthMethod("password");
  return { ok: true };
}

export async function signInWithSocial(provider: SocialProvider, intent: "login" | "signup" = "login"): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const providerId = provider === "google" ? "custom:google" : provider;
  if (provider === "google") rememberAuthMethod("google");
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `settlingin_google_intent=${intent}; Max-Age=900; Path=/; SameSite=Lax${secure}`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: providerId as SocialProvider,
    options: { redirectTo: `${callbackUrl()}?intent=${intent}`, scopes: provider === "google" ? "openid email profile" : undefined },
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function signOut() {
  const supabase = getSupabase();
  if (supabase) await supabase.auth.signOut();
  await fetch("/api/pickup/admin/session", { method: "DELETE" }).catch(() => undefined);
}

export async function hasSignedInSession() {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user);
}

export async function currentSessionIsSocial() {
  const supabase = getSupabase();
  if (!supabase) return false;
  const { data } = await supabase.auth.getUser();
  return isSocialAccount(data.user);
}

export async function sendPasswordReset(emailInput: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const email = emailInput.trim().toLowerCase();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: passwordResetRedirect() });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function updatePassword(nextPassword: string): Promise<AuthResult> {
  return completePasswordReset({ password: nextPassword });
}

const expiredReset = "This reset link has expired or was already used. Request a new one.";

export async function completePasswordReset(input: { password: string; tokenHash?: string | null; code?: string | null }): Promise<AuthResult> {
  if (input.password.length < 8) return { ok: false, message: "Use at least 8 characters." };
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  if (input.tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: input.tokenHash, type: "recovery" });
    if (error) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return { ok: false, message: expiredReset };
    }
  } else if (input.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(input.code);
    if (error) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return { ok: false, message: expiredReset };
    }
  } else {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return { ok: false, message: expiredReset };
  }
  const { error } = await supabase.auth.updateUser({ password: input.password });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function resendVerification(emailInput?: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const email = (emailInput || pendingEmail()).trim().toLowerCase();
  if (!email) return { ok: false, message: "Add the email address that should receive the link." };
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: callbackUrl() } });
  if (error) return { ok: false, message: error.message };
  rememberEmail(email);
  return { ok: true };
}

export async function changePendingEmail(nextEmail: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const email = nextEmail.trim().toLowerCase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, message: "Open the verification email from this address, or sign in again before changing it." };
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: callbackUrl() });
  if (error) return { ok: false, message: error.message };
  rememberEmail(email);
  return { ok: true };
}

export async function updateAccount(patch: Partial<Pick<AccountProfile, "firstName" | "otherName" | "lastName" | "phone" | "marketing" | "dateOfBirth" | "postcode" | "avatarUrl" | "citiesCovered" | "areasCovered" | "nationalInsurance">>): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { ok: false, message: "Sign in again to save these details." };
  if (patch.firstName !== undefined && patch.firstName.trim().length < 1) return { ok: false, message: "Enter your first name." };
  if (patch.lastName !== undefined && patch.lastName.trim().length < 1) return { ok: false, message: "Enter your last name." };
  const next: Record<string, string | boolean | null> = {};
  if (patch.firstName !== undefined) next.first_name = patch.firstName.trim();
  if (patch.otherName !== undefined) next.other_name = patch.otherName.trim();
  if (patch.lastName !== undefined) next.last_name = patch.lastName.trim();
  if (patch.phone !== undefined) next.phone = patch.phone.trim();
  if (patch.marketing !== undefined) next.marketing = patch.marketing;
  if (patch.dateOfBirth !== undefined) next.date_of_birth = patch.dateOfBirth || null;
  if (patch.postcode !== undefined) next.postcode = patch.postcode.trim().toUpperCase();
  if (patch.avatarUrl !== undefined) next.avatar_url = patch.avatarUrl;
  if (patch.citiesCovered !== undefined) next.cities_covered = patch.citiesCovered.trim();
  if (patch.areasCovered !== undefined) next.areas_covered = patch.areasCovered.trim();
  if (patch.nationalInsurance !== undefined) next.national_insurance = patch.nationalInsurance.replace(/\s+/g, "").toUpperCase();
  const { error } = await supabase.from("profiles").update(next).eq("id", user.id);
  if (error) return { ok: false, message: error.message };
  await supabase.from("account_notices").insert({ account_id: user.id, channel: "in_app", subject: "Profile updated", body: "Your profile details were saved.", category: "Account", href: "/dashboard/profile" });
  await supabase.auth.updateUser({
    data: {
      first_name: next.first_name,
      other_name: next.other_name,
      last_name: next.last_name,
      phone: next.phone,
      marketing: next.marketing,
    },
  });
  return { ok: true };
}

export async function becomePartner(category: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return { ok: false, message: "Sign in again to join as a partner." };
  const { error } = await supabase.from("profiles").update({
    account_type: "partner",
    partner_role: category,
    verification_status: "in_progress",
  }).eq("id", user.id);
  if (error) return { ok: false, message: error.message };
  const existing = await supabase.from("partner_applications").select("status").eq("user_id", user.id).maybeSingle();
  const application = existing.data
    ? await supabase.from("partner_applications").update({ category, status: existing.data.status === "pending" ? "pending" : "in_progress" }).eq("user_id", user.id)
    : await supabase.from("partner_applications").insert({ user_id: user.id, category, status: "in_progress", payload: { category } });
  if (application.error) return { ok: false, message: application.error.message };
  const updated = await supabase.auth.updateUser({ data: { account_type: "partner", partner_role: category } });
  if (updated.error) return { ok: false, message: updated.error.message };
  await supabase.auth.refreshSession();
  return { ok: true };
}

export async function markOnboardingComplete(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: true };
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: true };
  const { error } = await supabase.from("profiles").update({ onboarding_complete: true }).eq("id", data.user.id);
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function changePassword(current: string, nextPassword: string): Promise<AuthResult> {
  if (nextPassword.length < 8) return { ok: false, message: "Use at least 8 characters." };
  const supabase = getSupabase();
  if (!supabase || !isSupabaseConfigured()) return { ok: false, message: missing };
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) return { ok: false, message: "Sign in again to change your password." };
  const signed = await supabase.auth.signInWithPassword({ email, password: current });
  if (signed.error) return { ok: false, message: "The current password is not right." };
  const { error } = await supabase.auth.updateUser({ password: nextPassword });
  if (error) return { ok: false, message: error.message };
  if (data.user) await supabase.from("account_notices").insert({ account_id: data.user.id, channel: "in_app", subject: "Password changed", body: "Your SettlingIN password was changed. If this was not you, reset it and contact support.", category: "Account", href: "/dashboard/settings" });
  return { ok: true };
}

export async function deleteAccount(): Promise<AuthResult> {
  const supabase = getSupabase();
  const email = supabase ? (await supabase.auth.getUser()).data.user?.email?.trim().toLowerCase() ?? "" : "";
  const response = await fetch("/api/auth/account", { method: "DELETE" });
  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  if (!response.ok) return { ok: false, message: body?.message || "The account could not be deleted." };
  if (typeof window !== "undefined" && email) {
    for (const key of Object.keys(window.localStorage)) {
      if (key.toLowerCase().includes(email)) window.localStorage.removeItem(key);
    }
    if ((window.sessionStorage.getItem(PENDING_KEY) ?? "").toLowerCase() === email) window.sessionStorage.removeItem(PENDING_KEY);
  }
  await signOut();
  return { ok: true };
}

export function latestVerificationMail(): null {
  return null;
}

export function verificationPreview(): null {
  return null;
}
